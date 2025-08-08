const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Create contract from negotiation
router.post('/', auth, async (req, res) => {
  try {
    const { negotiationId, contractText, price, deadline } = req.body;
    const userId = req.user.userId;

    // Verify negotiation belongs to user
    const negotiationResult = await pool.query(`
      SELECT n.* FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1 AND (c.user_id = $2 OR pr.user_id = $2)
    `, [negotiationId, userId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    // Check if contract already exists
    const existingContract = await pool.query(`
      SELECT id FROM contracts WHERE negotiation_id = $1
    `, [negotiationId]);

    if (existingContract.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Contract already exists for this negotiation'
      });
    }

    // Create contract
    const contractResult = await pool.query(`
      INSERT INTO contracts (negotiation_id, contract_text, price, deadline)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [negotiationId, contractText, price, deadline]);

    res.status(201).json({
      success: true,
      message: 'Contract created successfully',
      data: contractResult.rows[0]
    });

  } catch (error) {
    console.error('Create contract error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating contract'
    });
  }
});

// Get contract details
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Get contract with negotiation details
    const contractResult = await pool.query(`
      SELECT c.*, n.project_id, n.provider_id,
             p.title as project_title, p.description as project_description,
             cl.full_name as client_name,
             pr.business_name as provider_name
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND (cl.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    res.json({
      success: true,
      data: contractResult.rows[0]
    });

  } catch (error) {
    console.error('Get contract error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching contract'
    });
  }
});

// Sign contract
router.post('/:id/sign', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { signature, role } = req.body;
    const userId = req.user.userId;

    if (!signature || !role) {
      return res.status(400).json({
        success: false,
        message: 'Signature and role are required'
      });
    }

    if (!['client', 'provider'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either "client" or "provider"'
      });
    }

    // Verify contract belongs to user
    const contractResult = await pool.query(`
      SELECT c.* FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND (cl.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    const contract = contractResult.rows[0];

    // Update contract with signature
    let updateQuery = '';
    let updateParams = [];

    if (role === 'client') {
      updateQuery = `
        UPDATE contracts 
        SET client_signature = $1,
            status = CASE 
              WHEN provider_signature IS NOT NULL THEN 'signed'
              ELSE 'pending_provider'
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `;
      updateParams = [signature, id];
    } else {
      updateQuery = `
        UPDATE contracts 
        SET provider_signature = $1,
            status = CASE 
              WHEN client_signature IS NOT NULL THEN 'signed'
              ELSE 'pending_client'
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `;
      updateParams = [signature, id];
    }

    await pool.query(updateQuery, updateParams);

    res.json({
      success: true,
      message: 'Contract signed successfully'
    });

  } catch (error) {
    console.error('Sign contract error:', error);
    res.status(500).json({
      success: false,
      message: 'Error signing contract'
    });
  }
});

// Get user's contracts
router.get('/user/contracts', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const userType = req.user.userType;
    const { status } = req.query;

    let query = '';
    const queryParams = [userId];

    if (userType === 'client') {
      query = `
        SELECT c.*, p.title as project_title, pr.business_name as provider_name
        FROM contracts c
        JOIN negotiations n ON c.negotiation_id = n.id
        JOIN projects p ON n.project_id = p.id
        JOIN clients cl ON p.client_id = cl.id
        JOIN providers pr ON n.provider_id = pr.id
        WHERE cl.user_id = $1
      `;
    } else if (userType === 'provider') {
      query = `
        SELECT c.*, p.title as project_title, cl.full_name as client_name
        FROM contracts c
        JOIN negotiations n ON c.negotiation_id = n.id
        JOIN projects p ON n.project_id = p.id
        JOIN clients cl ON p.client_id = cl.id
        JOIN providers pr ON n.provider_id = pr.id
        WHERE pr.user_id = $1
      `;
    }

    if (status) {
      query += ` AND c.status = $2`;
      queryParams.push(status);
    }

    query += ` ORDER BY c.created_at DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get user contracts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching contracts'
    });
  }
});

// Update contract status
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user.userId;

    // Verify contract belongs to user
    const contractResult = await pool.query(`
      SELECT c.id FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND (cl.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    // Update status
    await pool.query(`
      UPDATE contracts 
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [status, id]);

    res.json({
      success: true,
      message: 'Contract status updated successfully'
    });

  } catch (error) {
    console.error('Update contract status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating contract status'
    });
  }
});

// Download contract as PDF (placeholder)
router.get('/:id/download', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Verify contract belongs to user
    const contractResult = await pool.query(`
      SELECT c.*, p.title as project_title,
             cl.full_name as client_name,
             pr.business_name as provider_name
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.id = $1 AND (cl.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    const contract = contractResult.rows[0];

    // For now, return contract data as JSON
    // In production, you would generate a PDF here
    res.json({
      success: true,
      data: {
        contractText: contract.contract_text,
        projectTitle: contract.project_title,
        clientName: contract.client_name,
        providerName: contract.provider_name,
        price: contract.price,
        deadline: contract.deadline,
        status: contract.status
      }
    });

  } catch (error) {
    console.error('Download contract error:', error);
    res.status(500).json({
      success: false,
      message: 'Error downloading contract'
    });
  }
});

module.exports = router;