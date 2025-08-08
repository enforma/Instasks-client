const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Start a new negotiation
router.post('/', auth, async (req, res) => {
  try {
    const { projectId, providerId } = req.body;
    const userId = req.user.userId;

    // Verify project belongs to client
    const projectResult = await pool.query(`
      SELECT p.id FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1 AND c.user_id = $2
    `, [projectId, userId]);

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    // Check if negotiation already exists
    const existingNegotiation = await pool.query(`
      SELECT id FROM negotiations 
      WHERE project_id = $1 AND provider_id = $2
    `, [projectId, providerId]);

    if (existingNegotiation.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Negotiation already exists for this project and provider'
      });
    }

    // Create new negotiation
    const negotiationResult = await pool.query(`
      INSERT INTO negotiations (project_id, provider_id, status)
      VALUES ($1, $2, 'active')
      RETURNING *
    `, [projectId, providerId]);

    res.status(201).json({
      success: true,
      message: 'Negotiation started successfully',
      data: negotiationResult.rows[0]
    });

  } catch (error) {
    console.error('Start negotiation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error starting negotiation'
    });
  }
});

// Get negotiation details
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    // Get negotiation with project and provider details
    const negotiationResult = await pool.query(`
      SELECT n.*, 
             p.title as project_title, p.description as project_description,
             p.budget_min, p.budget_max, p.deadline,
             c.full_name as client_name,
             pr.business_name as provider_name, pr.rating, pr.total_reviews
      FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1 AND (c.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    const negotiation = negotiationResult.rows[0];

    // Parse messages
    const clientMessages = negotiation.client_agent_messages || [];
    const providerMessages = negotiation.provider_agent_messages || [];

    res.json({
      success: true,
      data: {
        negotiation,
        messages: {
          client: clientMessages,
          provider: providerMessages
        }
      }
    });

  } catch (error) {
    console.error('Get negotiation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching negotiation'
    });
  }
});

// Update negotiation status
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user.userId;

    // Verify negotiation belongs to user
    const negotiationResult = await pool.query(`
      SELECT n.id FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1 AND (c.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    // Update status
    await pool.query(`
      UPDATE negotiations 
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [status, id]);

    res.json({
      success: true,
      message: 'Negotiation status updated successfully'
    });

  } catch (error) {
    console.error('Update negotiation status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating negotiation status'
    });
  }
});

// Get user's negotiations (for both clients and providers)
router.get('/user/negotiations', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const userType = req.user.userType;
    const { status } = req.query;

    let query = '';
    const queryParams = [userId];

    if (userType === 'client') {
      query = `
        SELECT n.*, p.title as project_title, p.description as project_description,
               pr.business_name as provider_name, pr.rating, pr.total_reviews
        FROM negotiations n
        JOIN projects p ON n.project_id = p.id
        JOIN clients c ON p.client_id = c.id
        JOIN providers pr ON n.provider_id = pr.id
        WHERE c.user_id = $1
      `;
    } else if (userType === 'provider') {
      query = `
        SELECT n.*, p.title as project_title, p.description as project_description,
               c.full_name as client_name
        FROM negotiations n
        JOIN projects p ON n.project_id = p.id
        JOIN clients c ON p.client_id = c.id
        JOIN providers pr ON n.provider_id = pr.id
        WHERE pr.user_id = $1
      `;
    }

    if (status) {
      query += ` AND n.status = $2`;
      queryParams.push(status);
    }

    query += ` ORDER BY n.updated_at DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get user negotiations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching negotiations'
    });
  }
});

// Add message to negotiation
router.post('/:id/messages', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { message, role } = req.body;
    const userId = req.user.userId;

    if (!message || !role) {
      return res.status(400).json({
        success: false,
        message: 'Message and role are required'
      });
    }

    if (!['client', 'provider'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either "client" or "provider"'
      });
    }

    // Verify negotiation belongs to user
    const negotiationResult = await pool.query(`
      SELECT n.id FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1 AND (c.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    // Add message to appropriate field
    const messageData = { role, content: message, timestamp: new Date().toISOString() };
    
    if (role === 'client') {
      await pool.query(`
        UPDATE negotiations 
        SET client_agent_messages = COALESCE(client_agent_messages, '[]'::jsonb) || $1::jsonb,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify([messageData]), id]);
    } else {
      await pool.query(`
        UPDATE negotiations 
        SET provider_agent_messages = COALESCE(provider_agent_messages, '[]'::jsonb) || $1::jsonb,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify([messageData]), id]);
    }

    res.json({
      success: true,
      message: 'Message added successfully'
    });

  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding message'
    });
  }
});

// Finalize negotiation with agreement
router.post('/:id/finalize', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { finalPrice, finalDeadline } = req.body;
    const userId = req.user.userId;

    if (!finalPrice || !finalDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Final price and deadline are required'
      });
    }

    // Verify negotiation belongs to user
    const negotiationResult = await pool.query(`
      SELECT n.* FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1 AND (c.user_id = $2 OR pr.user_id = $2)
    `, [id, userId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    // Update negotiation with final terms
    await pool.query(`
      UPDATE negotiations 
      SET final_price = $1,
          final_deadline = $2,
          status = 'agreed',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [parseFloat(finalPrice), finalDeadline, id]);

    res.json({
      success: true,
      message: 'Negotiation finalized successfully'
    });

  } catch (error) {
    console.error('Finalize negotiation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error finalizing negotiation'
    });
  }
});

module.exports = router;