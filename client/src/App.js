import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';

// Components
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';

// Pages
import LandingPage from './pages/LandingPage';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ClientDashboard from './pages/client/ClientDashboard';
import ProviderDashboard from './pages/provider/ProviderDashboard';
import ProviderRegistration from './pages/provider/ProviderRegistration';
import ProviderDirectory from './pages/client/ProviderDirectory';
import ProjectCreation from './pages/client/ProjectCreation';
import NegotiationRoom from './pages/negotiation/NegotiationRoom';
import ContractView from './pages/contracts/ContractView';
import PaymentPage from './pages/payments/PaymentPage';

// Protected Route Component
const ProtectedRoute = ({ children, allowedUserTypes = [] }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedUserTypes.length > 0 && !allowedUserTypes.includes(user.userType)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Main App Component
const AppContent = () => {
  const { user } = useAuth();

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="pt-16">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/providers" element={<ProviderDirectory />} />

            {/* Protected Client Routes */}
            <Route
              path="/client/dashboard"
              element={
                <ProtectedRoute allowedUserTypes={['client']}>
                  <ClientDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/projects/new"
              element={
                <ProtectedRoute allowedUserTypes={['client']}>
                  <ProjectCreation />
                </ProtectedRoute>
              }
            />

            {/* Protected Provider Routes */}
            <Route
              path="/provider/dashboard"
              element={
                <ProtectedRoute allowedUserTypes={['provider']}>
                  <ProviderDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/provider/register"
              element={
                <ProtectedRoute allowedUserTypes={['provider']}>
                  <ProviderRegistration />
                </ProtectedRoute>
              }
            />

            {/* Shared Protected Routes */}
            <Route
              path="/negotiation/:id"
              element={
                <ProtectedRoute>
                  <NegotiationRoom />
                </ProtectedRoute>
              }
            />
            <Route
              path="/contract/:id"
              element={
                <ProtectedRoute>
                  <ContractView />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment/:contractId"
              element={
                <ProtectedRoute>
                  <PaymentPage />
                </ProtectedRoute>
              }
            />

            {/* Default Dashboard Route */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  {user?.userType === 'client' ? (
                    <Navigate to="/client/dashboard" replace />
                  ) : (
                    <Navigate to="/provider/dashboard" replace />
                  )}
                </ProtectedRoute>
              }
            />

            {/* Catch-all route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
};

// Root App Component
function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <AppContent />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#10B981',
                secondary: '#fff',
              },
            },
            error: {
              duration: 5000,
              iconTheme: {
                primary: '#EF4444',
                secondary: '#fff',
              },
            },
          }}
        />
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;