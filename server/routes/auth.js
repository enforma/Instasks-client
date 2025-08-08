const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { email, password, userType, ...userData } = req.body;

    // Validate input
    if (!email || !password || !userType) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, and user type are required'
      });
    }

    if (!['client', 'provider'].includes(userType)) {
      return res.status(400).json({
        success: false,
        message: 'User type must be either "client" or "provider"'
      });
    }

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const userResult = await pool.query(
      'INSERT INTO users (email, password_hash, user_type) VALUES ($1, $2, $3) RETURNING id, email, user_type',
      [email, passwordHash, userType]
    );

    const user = userResult.rows[0];

    // Create client or provider profile
    if (userType === 'client') {
      await pool.query(
        'INSERT INTO clients (user_id, full_name, phone, company_name) VALUES ($1, $2, $3, $4)',
        [user.id, userData.fullName || '', userData.phone || '', userData.companyName || '']
      );
    } else if (userType === 'provider') {
      await pool.query(
        'INSERT INTO providers (user_id, business_name, contact_name, phone, location_city, location_state) VALUES ($1, $2, $3, $4, $5, $6)',
        [
          user.id,
          userData.businessName || '',
          userData.contactName || '',
          userData.phone || '',
          userData.locationCity || '',
          userData.locationState || ''
        ]
      );
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, userType: user.user_type },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          userType: user.user_type
        },
        token
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error registering user'
    });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Find user
    const userResult = await pool.query(
      'SELECT id, email, password_hash, user_type FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const user = userResult.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, userType: user.user_type },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          userType: user.user_type
        },
        token
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during login'
    });
  }
});

// Get current user profile
router.get('/me', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const userType = req.user.userType;

    let profile = null;

    if (userType === 'client') {
      const result = await pool.query(`
        SELECT u.id, u.email, u.user_type, c.full_name, c.phone, c.company_name
        FROM users u
        LEFT JOIN clients c ON u.id = c.user_id
        WHERE u.id = $1
      `, [userId]);
      profile = result.rows[0];
    } else if (userType === 'provider') {
      const result = await pool.query(`
        SELECT u.id, u.email, u.user_type, p.*
        FROM users u
        LEFT JOIN providers p ON u.id = p.user_id
        WHERE u.id = $1
      `, [userId]);
      profile = result.rows[0];
    }

    res.json({
      success: true,
      data: { profile }
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile'
    });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const userType = req.user.userType;
    const updateData = req.body;

    if (userType === 'client') {
      await pool.query(`
        UPDATE clients 
        SET full_name = COALESCE($1, full_name),
            phone = COALESCE($2, phone),
            company_name = COALESCE($3, company_name),
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $4
      `, [updateData.fullName, updateData.phone, updateData.companyName, userId]);
    } else if (userType === 'provider') {
      await pool.query(`
        UPDATE providers 
        SET business_name = COALESCE($1, business_name),
            contact_name = COALESCE($2, contact_name),
            phone = COALESCE($3, phone),
            location_city = COALESCE($4, location_city),
            location_state = COALESCE($5, location_state),
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $6
      `, [
        updateData.businessName,
        updateData.contactName,
        updateData.phone,
        updateData.locationCity,
        updateData.locationState,
        userId
      ]);
    }

    res.json({
      success: true,
      message: 'Profile updated successfully'
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating profile'
    });
  }
});

module.exports = router;