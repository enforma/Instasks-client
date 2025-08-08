const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'server/uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Complete provider registration
router.post('/register', auth, upload.single('profileImage'), async (req, res) => {
  try {
    const userId = req.user.userId;
    const {
      businessName,
      contactName,
      phone,
      locationCity,
      locationState,
      servicesOffered,
      priceRangeMin,
      priceRangeMax,
      availableHours,
      turnaroundTime,
      yearsExperience,
      portfolioUrl,
      licensesCertifications,
      serviceArea
    } = req.body;

    // Validate required fields
    if (!businessName || !contactName || !servicesOffered) {
      return res.status(400).json({
        success: false,
        message: 'Business name, contact name, and services offered are required'
      });
    }

    const profileImageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    // Update provider profile
    await pool.query(`
      UPDATE providers 
      SET business_name = $1,
          contact_name = $2,
          phone = $3,
          location_city = $4,
          location_state = $5,
          services_offered = $6,
          price_range_min = $7,
          price_range_max = $8,
          available_hours = $9,
          turnaround_time = $10,
          years_experience = $11,
          portfolio_url = $12,
          licenses_certifications = $13,
          service_area = $14,
          profile_image_url = COALESCE($15, profile_image_url),
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $16
    `, [
      businessName,
      contactName,
      phone,
      locationCity,
      locationState,
      servicesOffered.split(',').map(s => s.trim()),
      priceRangeMin ? parseFloat(priceRangeMin) : null,
      priceRangeMax ? parseFloat(priceRangeMax) : null,
      availableHours,
      turnaroundTime,
      yearsExperience ? parseInt(yearsExperience) : null,
      portfolioUrl,
      licensesCertifications,
      serviceArea,
      profileImageUrl,
      userId
    ]);

    res.json({
      success: true,
      message: 'Provider profile updated successfully'
    });

  } catch (error) {
    console.error('Provider registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating provider profile'
    });
  }
});

// Get provider directory (for clients)
router.get('/directory', async (req, res) => {
  try {
    const {
      category,
      location,
      minRating,
      maxPrice,
      page = 1,
      limit = 12
    } = req.query;

    let query = `
      SELECT p.*, u.email,
             COUNT(r.id) as total_reviews,
             AVG(r.rating) as avg_rating
      FROM providers p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN reviews r ON p.user_id = r.reviewed_id
      WHERE p.is_verified = true
    `;

    const queryParams = [];
    let paramIndex = 1;

    if (category) {
      query += ` AND $${paramIndex} = ANY(p.services_offered)`;
      queryParams.push(category);
      paramIndex++;
    }

    if (location) {
      query += ` AND (p.location_city ILIKE $${paramIndex} OR p.location_state ILIKE $${paramIndex})`;
      queryParams.push(`%${location}%`);
      paramIndex++;
    }

    if (minRating) {
      query += ` AND p.rating >= $${paramIndex}`;
      queryParams.push(parseFloat(minRating));
      paramIndex++;
    }

    if (maxPrice) {
      query += ` AND p.price_range_max <= $${paramIndex}`;
      queryParams.push(parseFloat(maxPrice));
      paramIndex++;
    }

    query += ` GROUP BY p.id, u.email ORDER BY p.rating DESC, p.total_reviews DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(parseInt(limit), offset);

    const result = await pool.query(query, queryParams);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM providers p
      WHERE p.is_verified = true
    `;

    if (category || location || minRating || maxPrice) {
      countQuery += ` AND (`;
      const conditions = [];
      
      if (category) {
        conditions.push(`$${paramIndex} = ANY(p.services_offered)`);
        queryParams.push(category);
        paramIndex++;
      }
      
      if (location) {
        conditions.push(`(p.location_city ILIKE $${paramIndex} OR p.location_state ILIKE $${paramIndex})`);
        queryParams.push(`%${location}%`);
        paramIndex++;
      }
      
      if (minRating) {
        conditions.push(`p.rating >= $${paramIndex}`);
        queryParams.push(parseFloat(minRating));
        paramIndex++;
      }
      
      if (maxPrice) {
        conditions.push(`p.price_range_max <= $${paramIndex}`);
        queryParams.push(parseFloat(maxPrice));
        paramIndex++;
      }
      
      countQuery += conditions.join(' OR ') + `)`;
    }

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: {
        providers: result.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get providers error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching providers'
    });
  }
});

// Get provider profile by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT p.*, u.email,
             COUNT(r.id) as total_reviews,
             AVG(r.rating) as avg_rating
      FROM providers p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN reviews r ON p.user_id = r.reviewed_id
      WHERE p.id = $1 AND p.is_verified = true
      GROUP BY p.id, u.email
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found'
      });
    }

    // Get recent reviews
    const reviewsResult = await pool.query(`
      SELECT r.*, c.full_name as reviewer_name
      FROM reviews r
      JOIN clients c ON r.reviewer_id = c.user_id
      WHERE r.reviewed_id = $1
      ORDER BY r.created_at DESC
      LIMIT 5
    `, [result.rows[0].user_id]);

    res.json({
      success: true,
      data: {
        provider: result.rows[0],
        recentReviews: reviewsResult.rows
      }
    });

  } catch (error) {
    console.error('Get provider error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching provider'
    });
  }
});

// Update provider profile
router.put('/profile', auth, upload.single('profileImage'), async (req, res) => {
  try {
    const userId = req.user.userId;
    const updateData = req.body;

    let query = `
      UPDATE providers 
      SET updated_at = CURRENT_TIMESTAMP
    `;
    const queryParams = [];
    let paramIndex = 1;

    // Build dynamic update query
    const updates = [];
    
    if (updateData.businessName) {
      updates.push(`business_name = $${paramIndex}`);
      queryParams.push(updateData.businessName);
      paramIndex++;
    }
    
    if (updateData.contactName) {
      updates.push(`contact_name = $${paramIndex}`);
      queryParams.push(updateData.contactName);
      paramIndex++;
    }
    
    if (updateData.phone) {
      updates.push(`phone = $${paramIndex}`);
      queryParams.push(updateData.phone);
      paramIndex++;
    }
    
    if (updateData.locationCity) {
      updates.push(`location_city = $${paramIndex}`);
      queryParams.push(updateData.locationCity);
      paramIndex++;
    }
    
    if (updateData.locationState) {
      updates.push(`location_state = $${paramIndex}`);
      queryParams.push(updateData.locationState);
      paramIndex++;
    }
    
    if (updateData.servicesOffered) {
      updates.push(`services_offered = $${paramIndex}`);
      queryParams.push(updateData.servicesOffered.split(',').map(s => s.trim()));
      paramIndex++;
    }
    
    if (updateData.priceRangeMin) {
      updates.push(`price_range_min = $${paramIndex}`);
      queryParams.push(parseFloat(updateData.priceRangeMin));
      paramIndex++;
    }
    
    if (updateData.priceRangeMax) {
      updates.push(`price_range_max = $${paramIndex}`);
      queryParams.push(parseFloat(updateData.priceRangeMax));
      paramIndex++;
    }
    
    if (updateData.availableHours) {
      updates.push(`available_hours = $${paramIndex}`);
      queryParams.push(updateData.availableHours);
      paramIndex++;
    }
    
    if (updateData.turnaroundTime) {
      updates.push(`turnaround_time = $${paramIndex}`);
      queryParams.push(updateData.turnaroundTime);
      paramIndex++;
    }
    
    if (updateData.yearsExperience) {
      updates.push(`years_experience = $${paramIndex}`);
      queryParams.push(parseInt(updateData.yearsExperience));
      paramIndex++;
    }
    
    if (updateData.portfolioUrl) {
      updates.push(`portfolio_url = $${paramIndex}`);
      queryParams.push(updateData.portfolioUrl);
      paramIndex++;
    }
    
    if (updateData.licensesCertifications) {
      updates.push(`licenses_certifications = $${paramIndex}`);
      queryParams.push(updateData.licensesCertifications);
      paramIndex++;
    }
    
    if (updateData.serviceArea) {
      updates.push(`service_area = $${paramIndex}`);
      queryParams.push(updateData.serviceArea);
      paramIndex++;
    }
    
    if (req.file) {
      updates.push(`profile_image_url = $${paramIndex}`);
      queryParams.push(`/uploads/${req.file.filename}`);
      paramIndex++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    query += `, ${updates.join(', ')} WHERE user_id = $${paramIndex}`;
    queryParams.push(userId);

    await pool.query(query, queryParams);

    res.json({
      success: true,
      message: 'Provider profile updated successfully'
    });

  } catch (error) {
    console.error('Update provider error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating provider profile'
    });
  }
});

// Get provider's current profile
router.get('/profile/me', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    const result = await pool.query(`
      SELECT p.*, u.email
      FROM providers p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = $1
    `, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Provider profile not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Get provider profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching provider profile'
    });
  }
});

module.exports = router;