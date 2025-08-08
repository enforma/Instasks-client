const express = require('express');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Create new project
router.post('/projects', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const {
      title,
      description,
      category,
      budgetMin,
      budgetMax,
      deadline
    } = req.body;

    // Validate required fields
    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Title and description are required'
      });
    }

    // Get client ID
    const clientResult = await pool.query(
      'SELECT id FROM clients WHERE user_id = $1',
      [userId]
    );

    if (clientResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Client profile not found'
      });
    }

    const clientId = clientResult.rows[0].id;

    // Create project
    const projectResult = await pool.query(`
      INSERT INTO projects (client_id, title, description, category, budget_min, budget_max, deadline)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [
      clientId,
      title,
      description,
      category,
      budgetMin ? parseFloat(budgetMin) : null,
      budgetMax ? parseFloat(budgetMax) : null,
      deadline
    ]);

    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      data: projectResult.rows[0]
    });

  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating project'
    });
  }
});

// Get client's projects
router.get('/projects', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { status, page = 1, limit = 10 } = req.query;

    // Get client ID
    const clientResult = await pool.query(
      'SELECT id FROM clients WHERE user_id = $1',
      [userId]
    );

    if (clientResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Client profile not found'
      });
    }

    const clientId = clientResult.rows[0].id;

    // Build query
    let query = `
      SELECT p.*, 
             COUNT(n.id) as negotiation_count,
             COUNT(CASE WHEN n.status = 'active' THEN 1 END) as active_negotiations
      FROM projects p
      LEFT JOIN negotiations n ON p.id = n.project_id
      WHERE p.client_id = $1
    `;

    const queryParams = [clientId];
    let paramIndex = 2;

    if (status) {
      query += ` AND p.status = $${paramIndex}`;
      queryParams.push(status);
      paramIndex++;
    }

    query += ` GROUP BY p.id ORDER BY p.created_at DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(parseInt(limit), offset);

    const result = await pool.query(query, queryParams);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM projects p
      WHERE p.client_id = $1
    `;

    if (status) {
      countQuery += ` AND p.status = $2`;
    }

    const countResult = await pool.query(countQuery, status ? [clientId, status] : [clientId]);
    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: {
        projects: result.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching projects'
    });
  }
});

// Get specific project with negotiations
router.get('/projects/:id', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    // Get project with client verification
    const projectResult = await pool.query(`
      SELECT p.*, c.full_name as client_name
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1 AND c.user_id = $2
    `, [id, userId]);

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    const project = projectResult.rows[0];

    // Get negotiations for this project
    const negotiationsResult = await pool.query(`
      SELECT n.*, p.business_name as provider_name, p.rating, p.total_reviews
      FROM negotiations n
      JOIN providers p ON n.provider_id = p.id
      WHERE n.project_id = $1
      ORDER BY n.created_at DESC
    `, [id]);

    res.json({
      success: true,
      data: {
        project,
        negotiations: negotiationsResult.rows
      }
    });

  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching project'
    });
  }
});

// Update project
router.put('/projects/:id', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;
    const updateData = req.body;

    // Verify project belongs to client
    const projectResult = await pool.query(`
      SELECT p.id FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1 AND c.user_id = $2
    `, [id, userId]);

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    // Build update query
    let query = `UPDATE projects SET updated_at = CURRENT_TIMESTAMP`;
    const queryParams = [];
    let paramIndex = 1;

    const updates = [];

    if (updateData.title) {
      updates.push(`title = $${paramIndex}`);
      queryParams.push(updateData.title);
      paramIndex++;
    }

    if (updateData.description) {
      updates.push(`description = $${paramIndex}`);
      queryParams.push(updateData.description);
      paramIndex++;
    }

    if (updateData.category) {
      updates.push(`category = $${paramIndex}`);
      queryParams.push(updateData.category);
      paramIndex++;
    }

    if (updateData.budgetMin) {
      updates.push(`budget_min = $${paramIndex}`);
      queryParams.push(parseFloat(updateData.budgetMin));
      paramIndex++;
    }

    if (updateData.budgetMax) {
      updates.push(`budget_max = $${paramIndex}`);
      queryParams.push(parseFloat(updateData.budgetMax));
      paramIndex++;
    }

    if (updateData.deadline) {
      updates.push(`deadline = $${paramIndex}`);
      queryParams.push(updateData.deadline);
      paramIndex++;
    }

    if (updateData.status) {
      updates.push(`status = $${paramIndex}`);
      queryParams.push(updateData.status);
      paramIndex++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    query += `, ${updates.join(', ')} WHERE id = $${paramIndex}`;
    queryParams.push(id);

    await pool.query(query, queryParams);

    res.json({
      success: true,
      message: 'Project updated successfully'
    });

  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating project'
    });
  }
});

// Get client's active negotiations
router.get('/negotiations', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { status } = req.query;

    // Get client's negotiations
    let query = `
      SELECT n.*, p.title as project_title, p.description as project_description,
             pr.business_name as provider_name, pr.rating, pr.total_reviews
      FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE c.user_id = $1
    `;

    const queryParams = [userId];
    let paramIndex = 2;

    if (status) {
      query += ` AND n.status = $${paramIndex}`;
      queryParams.push(status);
    }

    query += ` ORDER BY n.updated_at DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get negotiations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching negotiations'
    });
  }
});

// Get client's contracts
router.get('/contracts', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { status } = req.query;

    // Get client's contracts
    let query = `
      SELECT c.*, p.title as project_title, pr.business_name as provider_name
      FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE cl.user_id = $1
    `;

    const queryParams = [userId];
    let paramIndex = 2;

    if (status) {
      query += ` AND c.status = $${paramIndex}`;
      queryParams.push(status);
    }

    query += ` ORDER BY c.created_at DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Get contracts error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching contracts'
    });
  }
});

// Sign contract
router.post('/contracts/:id/sign', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;
    const { signature } = req.body;

    if (!signature) {
      return res.status(400).json({
        success: false,
        message: 'Signature is required'
      });
    }

    // Verify contract belongs to client
    const contractResult = await pool.query(`
      SELECT c.* FROM contracts c
      JOIN negotiations n ON c.negotiation_id = n.id
      JOIN projects p ON n.project_id = p.id
      JOIN clients cl ON p.client_id = cl.id
      WHERE c.id = $1 AND cl.user_id = $2
    `, [id, userId]);

    if (contractResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Contract not found'
      });
    }

    // Update contract with client signature
    await pool.query(`
      UPDATE contracts 
      SET client_signature = $1,
          status = CASE 
            WHEN provider_signature IS NOT NULL THEN 'signed'
            ELSE 'pending_provider'
          END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [signature, id]);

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

// Mark project as completed
router.post('/projects/:id/complete', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { id } = req.params;

    // Verify project belongs to client
    const projectResult = await pool.query(`
      SELECT p.id FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1 AND c.user_id = $2
    `, [id, userId]);

    if (projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    // Update project status
    await pool.query(`
      UPDATE projects 
      SET status = 'completed',
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [id]);

    res.json({
      success: true,
      message: 'Project marked as completed'
    });

  } catch (error) {
    console.error('Complete project error:', error);
    res.status(500).json({
      success: false,
      message: 'Error completing project'
    });
  }
});

module.exports = router;