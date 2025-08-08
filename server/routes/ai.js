const express = require('express');
const OpenAI = require('openai');
const pool = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Client AI Agent - Find relevant providers
router.post('/client/find-providers', auth, async (req, res) => {
  try {
    const { projectDescription, category, budget, deadline } = req.body;
    const userId = req.user.userId;

    // Get client info
    const clientResult = await pool.query(`
      SELECT c.* FROM clients c 
      WHERE c.user_id = $1
    `, [userId]);

    if (clientResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Client profile not found'
      });
    }

    const client = clientResult.rows[0];

    // Search for relevant providers
    let query = `
      SELECT p.*, u.email,
             CASE 
               WHEN p.services_offered && $1 THEN 3
               WHEN p.location_city ILIKE $2 OR p.location_state ILIKE $2 THEN 2
               ELSE 1
             END as relevance_score
      FROM providers p
      JOIN users u ON p.user_id = u.id
      WHERE p.is_verified = true
    `;

    const queryParams = [];
    let paramIndex = 1;

    if (category) {
      query += ` AND ($${paramIndex} = ANY(p.services_offered) OR p.services_offered IS NULL)`;
      queryParams.push([category]);
      paramIndex++;
    }

    if (budget) {
      query += ` AND (p.price_range_min <= $${paramIndex} OR p.price_range_max >= $${paramIndex})`;
      queryParams.push(budget);
      paramIndex++;
    }

    query += ` ORDER BY relevance_score DESC, p.rating DESC LIMIT 10`;

    const providersResult = await pool.query(query, queryParams);
    const providers = providersResult.rows.slice(0, 3); // Get top 3

    // Generate AI analysis of providers
    const analysisPrompt = `
      Analyze these service providers for a client project:
      
      Project Description: ${projectDescription}
      Category: ${category}
      Budget: $${budget}
      Deadline: ${deadline}
      
      Providers:
      ${providers.map((p, i) => `
        ${i + 1}. ${p.business_name}
        - Services: ${p.services_offered?.join(', ') || 'Not specified'}
        - Price Range: $${p.price_range_min || 'N/A'} - $${p.price_range_max || 'N/A'}
        - Rating: ${p.rating}/5 (${p.total_reviews} reviews)
        - Experience: ${p.years_experience} years
        - Location: ${p.location_city}, ${p.location_state}
        - Turnaround: ${p.turnaround_time}
      `).join('')}
      
      Provide a brief analysis of each provider's suitability for this project, considering:
      1. Service match
      2. Budget compatibility
      3. Timeline feasibility
      4. Experience level
      5. Location relevance
      
      Format as JSON with provider_id and analysis for each.
    `;

    const analysisResponse = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: analysisPrompt }],
      temperature: 0.7,
    });

    const analysis = JSON.parse(analysisResponse.choices[0].message.content);

    res.json({
      success: true,
      data: {
        providers,
        analysis
      }
    });

  } catch (error) {
    console.error('Find providers error:', error);
    res.status(500).json({
      success: false,
      message: 'Error finding providers'
    });
  }
});

// Client AI Agent - Negotiate with provider
router.post('/client/negotiate', auth, async (req, res) => {
  try {
    const { providerId, projectId, message, negotiationHistory } = req.body;
    const userId = req.user.userId;

    // Get project and provider details
    const projectResult = await pool.query(`
      SELECT p.*, c.full_name as client_name 
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1 AND c.user_id = $2
    `, [projectId, userId]);

    const providerResult = await pool.query(`
      SELECT p.*, u.email FROM providers p
      JOIN users u ON p.user_id = u.id
      WHERE p.id = $1
    `, [providerId]);

    if (projectResult.rows.length === 0 || providerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project or provider not found'
      });
    }

    const project = projectResult.rows[0];
    const provider = providerResult.rows[0];

    // Create negotiation context for AI
    const negotiationPrompt = `
      You are an AI agent representing a client in a service negotiation.
      
      Client: ${project.client_name}
      Project: ${project.title}
      Description: ${project.description}
      Budget: $${project.budget_min} - $${project.budget_max}
      Deadline: ${project.deadline}
      
      Provider: ${provider.business_name}
      Services: ${provider.services_offered?.join(', ')}
      Price Range: $${provider.price_range_min} - $${provider.price_range_max}
      Experience: ${provider.years_experience} years
      Rating: ${provider.rating}/5
      
      Client's latest message: ${message}
      
      Previous negotiation history:
      ${negotiationHistory?.map(msg => `${msg.role}: ${msg.content}`).join('\n') || 'No previous messages'}
      
      Respond as the client's AI agent. Consider:
      1. Budget constraints
      2. Timeline requirements
      3. Quality expectations
      4. Provider's experience and rating
      
      Provide a professional, constructive response that advances the negotiation.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: negotiationPrompt }],
      temperature: 0.7,
    });

    const aiResponse = response.choices[0].message.content;

    // Store negotiation message
    await pool.query(`
      INSERT INTO negotiations (project_id, provider_id, client_agent_messages)
      VALUES ($1, $2, $3)
      ON CONFLICT (project_id, provider_id) 
      DO UPDATE SET 
        client_agent_messages = COALESCE(negotiations.client_agent_messages, '[]'::jsonb) || $3::jsonb,
        updated_at = CURRENT_TIMESTAMP
    `, [projectId, providerId, JSON.stringify([{ role: 'client', content: message }, { role: 'ai', content: aiResponse }])]);

    res.json({
      success: true,
      data: {
        response: aiResponse,
        negotiationId: `${projectId}-${providerId}`
      }
    });

  } catch (error) {
    console.error('Client negotiation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during negotiation'
    });
  }
});

// Provider AI Agent - Respond to client
router.post('/provider/respond', auth, async (req, res) => {
  try {
    const { projectId, clientMessage, negotiationHistory } = req.body;
    const userId = req.user.userId;

    // Get provider and project details
    const providerResult = await pool.query(`
      SELECT p.*, u.email FROM providers p
      JOIN users u ON p.user_id = u.id
      WHERE p.user_id = $1
    `, [userId]);

    const projectResult = await pool.query(`
      SELECT p.*, c.full_name as client_name 
      FROM projects p
      JOIN clients c ON p.client_id = c.id
      WHERE p.id = $1
    `, [projectId]);

    if (providerResult.rows.length === 0 || projectResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Provider or project not found'
      });
    }

    const provider = providerResult.rows[0];
    const project = projectResult.rows[0];

    // Create provider AI response
    const providerPrompt = `
      You are an AI agent representing a service provider in a negotiation.
      
      Provider: ${provider.business_name}
      Services: ${provider.services_offered?.join(', ')}
      Price Range: $${provider.price_range_min} - $${provider.price_range_max}
      Experience: ${provider.years_experience} years
      Rating: ${provider.rating}/5
      Turnaround Time: ${provider.turnaround_time}
      Available Hours: ${provider.available_hours}
      
      Project: ${project.title}
      Description: ${project.description}
      Client Budget: $${project.budget_min} - $${project.budget_max}
      Deadline: ${project.deadline}
      Client: ${project.client_name}
      
      Client's message: ${clientMessage}
      
      Previous negotiation history:
      ${negotiationHistory?.map(msg => `${msg.role}: ${msg.content}`).join('\n') || 'No previous messages'}
      
      Respond as the provider's AI agent. Consider:
      1. Provider's pricing strategy
      2. Availability and capacity
      3. Project complexity
      4. Client's budget and timeline
      5. Competitive positioning
      
      Provide a professional response that advances the negotiation toward agreement.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: providerPrompt }],
      temperature: 0.7,
    });

    const aiResponse = response.choices[0].message.content;

    // Store provider response
    await pool.query(`
      UPDATE negotiations 
      SET provider_agent_messages = COALESCE(provider_agent_messages, '[]'::jsonb) || $1::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE project_id = $2 AND provider_id = $3
    `, [JSON.stringify([{ role: 'provider', content: aiResponse }]), projectId, provider.id]);

    res.json({
      success: true,
      data: {
        response: aiResponse
      }
    });

  } catch (error) {
    console.error('Provider response error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating provider response'
    });
  }
});

// Generate contract from negotiation
router.post('/generate-contract', auth, async (req, res) => {
  try {
    const { negotiationId, finalPrice, finalDeadline } = req.body;
    const userId = req.user.userId;

    // Get negotiation details
    const negotiationResult = await pool.query(`
      SELECT n.*, p.title as project_title, p.description, 
             c.full_name as client_name, pr.business_name as provider_name
      FROM negotiations n
      JOIN projects p ON n.project_id = p.id
      JOIN clients c ON p.client_id = c.id
      JOIN providers pr ON n.provider_id = pr.id
      WHERE n.id = $1
    `, [negotiationId]);

    if (negotiationResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Negotiation not found'
      });
    }

    const negotiation = negotiationResult.rows[0];

    // Generate contract using AI
    const contractPrompt = `
      Generate a professional service contract based on this negotiation:
      
      Project: ${negotiation.project_title}
      Description: ${negotiation.description}
      Client: ${negotiation.client_name}
      Provider: ${negotiation.provider_name}
      Final Price: $${finalPrice}
      Final Deadline: ${finalDeadline}
      
      Include standard contract terms:
      1. Scope of work
      2. Payment terms and schedule
      3. Timeline and milestones
      4. Deliverables
      5. Intellectual property rights
      6. Confidentiality
      7. Termination clauses
      8. Dispute resolution
      9. Force majeure
      10. Governing law
      
      Format as a professional legal contract.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: contractPrompt }],
      temperature: 0.3,
    });

    const contractText = response.choices[0].message.content;

    // Create contract record
    const contractResult = await pool.query(`
      INSERT INTO contracts (negotiation_id, contract_text, price, deadline)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `, [negotiationId, contractText, finalPrice, finalDeadline]);

    res.json({
      success: true,
      data: {
        contractId: contractResult.rows[0].id,
        contractText
      }
    });

  } catch (error) {
    console.error('Contract generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating contract'
    });
  }
});

module.exports = router;