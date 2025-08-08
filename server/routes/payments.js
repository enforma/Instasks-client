const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Create payment intent for contract
router.post('/create-payment-intent', auth, async (req, res) => {
  try {
    const { contractId } = req.body;
    const userId = req.user.userId;

    // Verify contract belongs to client
    const contractResult = await pool.query(`
      SELECT c.*, p.title as project_title
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      WHERE c.id = $1 AND cl.user_id = $2
    `, [contractId, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    const contract = contractResult.rows[0];

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(contract.price * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        contractId: contract.id,
        projectTitle: contract.project_title
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    // Update contract with payment intent ID
    await pool.query(`
      UPDATE contracts 
      SET stripe_payment_intent_id = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [paymentIntent.id, contractId]);

    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        amount: contract.price
      }
    });

  } catch (error) {
    console.error('Create payment intent error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating payment intent'
    });
  }
});

// Confirm payment and release funds
router.post('/confirm-payment', auth, async (req, res) => {
  try {
    const { contractId, paymentIntentId } = req.body;
    const userId = req.user.userId;

    // Verify contract belongs to client
    const contractResult = await pool.query(`
      SELECT c.*, n.provider_id, pr.stripe_account_id
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND cl.user_id = $2
    `, [contractId, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    const contract = contractResult.rows[0];

    // Verify payment intent
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({
        success: false,
        message: 'Payment not completed'
      });
    }

    // Transfer funds to provider's Stripe account
    if (contract.stripe_account_id) {
      const transfer = await stripe.transfers.create({
        amount: Math.round(contract.price * 100 * 0.95), // 95% to provider, 5% platform fee
        currency: 'usd',
        destination: contract.stripe_account_id,
        metadata: {
          contractId: contract.id,
          providerId: contract.provider_id
        }
      });

      // Update contract status
      await pool.query(`
        UPDATE contracts 
        SET status = 'paid',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [contractId]);

      res.json({
        success: true,
        message: 'Payment confirmed and funds transferred to provider',
        data: {
          transferId: transfer.id,
          amount: contract.price
        }
      });
    } else {
      // Provider doesn't have Stripe account, hold funds in escrow
      await pool.query(`
        UPDATE contracts 
        SET status = 'escrow_held',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [contractId]);

      res.json({
        success: true,
        message: 'Payment confirmed and funds held in escrow',
        data: {
          amount: contract.price
        }
      });
    }

  } catch (error) {
    console.error('Confirm payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Error confirming payment'
    });
  }
});

// Release escrow funds to provider
router.post('/release-escrow', auth, async (req, res) => {
  try {
    const { contractId } = req.body;
    const userId = req.user.userId;

    // Verify contract belongs to client
    const contractResult = await pool.query(`
      SELECT c.*, n.provider_id, pr.stripe_account_id
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND cl.user_id = $2 AND c.status = 'escrow_held'
    `, [contractId, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found or not in escrow'
      });
    }

    const contract = contractResult.rows[0];

    if (contract.stripe_account_id) {
      // Transfer funds to provider's Stripe account
      const transfer = await stripe.transfers.create({
        amount: Math.round(contract.price * 100 * 0.95), // 95% to provider, 5% platform fee
        currency: 'usd',
        destination: contract.stripe_account_id,
        metadata: {
          contractId: contract.id,
          providerId: contract.provider_id
        }
      });

      // Update contract status
      await pool.query(`
        UPDATE contracts 
        SET status = 'completed',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [contractId]);

      res.json({
        success: true,
        message: 'Escrow funds released to provider',
        data: {
          transferId: transfer.id,
          amount: contract.price
        }
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Provider does not have a Stripe account set up'
      });
    }

  } catch (error) {
    console.error('Release escrow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error releasing escrow funds'
    });
  }
});

// Get payment status
router.get('/status/:contractId', auth, async (req, res) => {
  try {
    const { contractId } = req.params;
    const userId = req.user.userId;

    // Get contract payment status
    const contractResult = await pool.query(`
      SELECT c.*, p.title as project_title
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND (cl.user_id = $2 OR pr.user_id = $2)
    `, [contractId, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    const contract = contractResult.rows[0];

    // Get Stripe payment intent status if exists
    let paymentStatus = null;
    if (contract.stripe_payment_intent_id) {
      try {
        const paymentIntent = await stripe.paymentIntents.retrieve(contract.stripe_payment_intent_id);
        paymentStatus = {
          status: paymentIntent.status,
          amount: paymentIntent.amount / 100,
          currency: paymentIntent.currency
        };
      } catch (error) {
        console.error('Error retrieving payment intent:', error);
      }
    }

    res.json({
      success: true,
      data: {
        contract,
        paymentStatus
      }
    });

  } catch (error) {
    console.error('Get payment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching payment status'
    });
  }
});

// Setup provider Stripe account
router.post('/setup-provider-account', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { accountToken } = req.body;

    if (!accountToken) {
      return res.status(400).json({
        success: false,
        message: 'Account token is required'
      });
    }

    // Verify user is a provider
    const providerResult = await pool.query(`
      SELECT p.id FROM providers p
      WHERE p.user_id = $1
    `, [userId]);

    if (providerResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Only providers can setup Stripe accounts'
      });
    }

    // Create Stripe account
    const account = await stripe.accounts.create({
      type: 'express',
      country: 'US',
      email: req.user.email,
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
    });

    // Update provider with Stripe account ID
    await pool.query(`
      UPDATE providers 
      SET stripe_account_id = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $2
    `, [account.id, userId]);

    // Create account link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: `${process.env.CLIENT_URL}/provider/dashboard`,
      return_url: `${process.env.CLIENT_URL}/provider/dashboard`,
      type: 'account_onboarding',
    });

    res.json({
      success: true,
      message: 'Stripe account created successfully',
      data: {
        accountId: account.id,
        accountLink: accountLink.url
      }
    });

  } catch (error) {
    console.error('Setup provider account error:', error);
    res.status(500).json({
      success: false,
      message: 'Error setting up Stripe account'
    });
  }
});

// Get provider's payment history
router.get('/provider/history', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Verify user is a provider
    const providerResult = await pool.query(`
      SELECT p.id FROM providers p
      WHERE p.user_id = $1
    `, [userId]);

    if (providerResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Only providers can access payment history'
      });
    }

    // Get provider's completed contracts
    const contractsResult = await pool.query(`
      SELECT c.*, p.title as project_title, cl.full_name as client_name
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE pr.user_id = $1 AND c.status IN ('paid', 'completed')
      ORDER BY c.updated_at DESC
    `, [userId]);

    res.json({
      success: true,
      data: contractsResult.rows
    });

  } catch (error) {
    console.error('Get provider history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching payment history'
    });
  }
});

module.exports = router;