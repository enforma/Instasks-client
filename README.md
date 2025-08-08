# Instasks - AI-Powered Client-Provider Negotiation Platform

A comprehensive full-stack web application that connects clients with service providers through intelligent AI agents for negotiation, contract generation, and secure escrow payments.

## 🚀 Features

### Core Functionality
- **Dual Portals**: Separate interfaces for clients and service providers
- **AI-Powered Matching**: Intelligent provider discovery based on project requirements
- **Smart Negotiation**: AI agents handle negotiations between clients and providers
- **Automated Contracts**: AI-generated contracts with e-signature support
- **Secure Escrow**: Stripe-powered payment system with escrow protection
- **Real-time Communication**: Socket.IO for live notifications and updates

### Client Portal
- Project creation and management
- AI-powered provider matching
- Negotiation through AI agents
- Contract review and signing
- Payment management and escrow release

### Provider Portal
- Complete profile registration with verification
- Service portfolio management
- AI-assisted negotiation responses
- Contract management and signing
- Payment tracking and history

### AI Agent Features
- **Client Agent**: Analyzes project requirements and finds optimal providers
- **Provider Agent**: Responds to client inquiries with pricing and availability
- **Negotiation Agent**: Facilitates fair pricing and timeline agreements
- **Contract Agent**: Generates professional legal contracts

## 🛠️ Technology Stack

### Backend
- **Node.js** with Express.js
- **PostgreSQL** database with connection pooling
- **JWT** authentication and authorization
- **Socket.IO** for real-time features
- **Stripe** for payment processing
- **OpenAI GPT-4** for AI agents
- **Multer** for file uploads
- **Nodemailer** for email notifications

### Frontend
- **React.js** with functional components and hooks
- **React Router** for navigation
- **Tailwind CSS** for styling
- **Axios** for API communication
- **Socket.IO Client** for real-time updates
- **React Hook Form** for form management
- **React Hot Toast** for notifications
- **Lucide React** for icons

### DevOps & Tools
- **Concurrently** for running multiple processes
- **Nodemon** for development server
- **PostCSS** and **Autoprefixer** for CSS processing

## 📋 Prerequisites

Before running this application, ensure you have:

- **Node.js** (v16 or higher)
- **PostgreSQL** database
- **npm** or **yarn** package manager
- **OpenAI API Key** for AI features
- **Stripe Account** for payments

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd instasks-client-provider-platform
```

### 2. Install Dependencies
```bash
# Install server dependencies
npm install

# Install client dependencies
cd client && npm install
cd ..
```

### 3. Environment Setup
Create a `.env` file in the root directory:
```env
# Database Configuration
DB_USER=postgres
DB_HOST=localhost
DB_NAME=instasks_db
DB_PASSWORD=your_password
DB_PORT=5432

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key

# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-email-password

# Application Configuration
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
```

### 4. Database Setup
```bash
# Create PostgreSQL database
createdb instasks_db

# The application will automatically create tables on startup
```

### 5. Start Development Servers
```bash
# Start both server and client in development mode
npm run dev

# Or start them separately:
# Server only
npm run server

# Client only
npm run client
```

The application will be available at:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000

## 📁 Project Structure

```
instasks-client-provider-platform/
├── server/                 # Backend application
│   ├── config/            # Database and configuration
│   ├── middleware/        # Authentication middleware
│   ├── routes/            # API route handlers
│   ├── uploads/           # File upload directory
│   └── index.js           # Server entry point
├── client/                # Frontend React application
│   ├── public/            # Static assets
│   ├── src/               # React source code
│   │   ├── components/    # Reusable components
│   │   ├── contexts/      # React contexts
│   │   ├── pages/         # Page components
│   │   └── App.js         # Main app component
│   └── package.json       # Client dependencies
├── package.json           # Root package.json
└── README.md             # This file
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile

### Providers
- `POST /api/providers/register` - Complete provider registration
- `GET /api/providers/directory` - Get provider directory
- `GET /api/providers/:id` - Get provider details
- `PUT /api/providers/profile` - Update provider profile

### Clients
- `POST /api/clients/projects` - Create new project
- `GET /api/clients/projects` - Get client's projects
- `GET /api/clients/projects/:id` - Get project details
- `PUT /api/clients/projects/:id` - Update project

### AI Agents
- `POST /api/ai/client/find-providers` - AI provider matching
- `POST /api/ai/client/negotiate` - Client AI negotiation
- `POST /api/ai/provider/respond` - Provider AI response
- `POST /api/ai/generate-contract` - Generate contract

### Negotiations
- `POST /api/negotiations` - Start negotiation
- `GET /api/negotiations/:id` - Get negotiation details
- `POST /api/negotiations/:id/messages` - Add message
- `POST /api/negotiations/:id/finalize` - Finalize negotiation

### Contracts
- `POST /api/contracts` - Create contract
- `GET /api/contracts/:id` - Get contract details
- `POST /api/contracts/:id/sign` - Sign contract

### Payments
- `POST /api/payments/create-payment-intent` - Create payment intent
- `POST /api/payments/confirm-payment` - Confirm payment
- `POST /api/payments/release-escrow` - Release escrow funds
- `GET /api/payments/status/:contractId` - Get payment status

## 🎯 Key Features Explained

### AI-Powered Provider Matching
The system uses OpenAI GPT-4 to analyze project requirements and match them with the most suitable providers based on:
- Service category alignment
- Budget compatibility
- Location relevance
- Experience level
- Availability and ratings

### Smart Negotiation System
AI agents facilitate negotiations by:
- Understanding project requirements
- Analyzing provider capabilities
- Suggesting fair pricing
- Handling timeline discussions
- Managing scope changes

### Automated Contract Generation
Contracts are generated using AI that includes:
- Project scope and deliverables
- Payment terms and milestones
- Timeline and deadlines
- Intellectual property rights
- Dispute resolution procedures
- Legal compliance requirements

### Secure Escrow System
Payments are processed through Stripe with:
- Full payment upfront to escrow
- Release only upon client approval
- Automatic provider payout
- Dispute resolution support
- Transaction history tracking

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for password security
- **Input Validation**: Comprehensive form validation
- **SQL Injection Protection**: Parameterized queries
- **CORS Configuration**: Cross-origin request handling
- **File Upload Security**: Type and size validation

## 🚀 Deployment

### Production Build
```bash
# Build the React application
npm run build

# Start production server
npm start
```

### Environment Variables for Production
Ensure all environment variables are properly set for production:
- Use strong JWT secrets
- Configure production database
- Set up production Stripe keys
- Configure email service
- Set proper CORS origins

### Database Migration
The application automatically creates database tables on startup. For production, consider using a proper migration system.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 🔮 Future Enhancements

- **Rating & Review System**: Post-completion feedback
- **AI-Generated Invoices**: Automated billing
- **Time Tracking**: Project progress monitoring
- **Built-in Chat**: Real-time communication
- **Mobile App**: React Native implementation
- **Advanced Analytics**: Business intelligence dashboard
- **Multi-language Support**: Internationalization
- **Advanced AI Features**: Predictive pricing, risk assessment

---

**Built with ❤️ using modern web technologies**