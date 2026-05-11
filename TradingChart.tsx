import { useState } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../AuthContext';
import { loginWithGoogle } from '../firebase';
import { Activity, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Login() {
  const { user, loading } = useAuth();
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  if (loading) return null;
  if (user) return <Navigate to="/" />;

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setError('');
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err.message || 'Failed to login with Google');
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md p-8 bg-gray-900/50 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl"
      >
        <div className="flex justify-center mb-8">
          <div className="p-3 bg-blue-500/10 rounded-xl">
            <Activity className="h-10 w-10 text-blue-500" />
          </div>
        </div>
        
        <h1 className="text-2xl font-bold text-center text-white mb-2">Welcome to MedistryAI</h1>
        <p className="text-gray-400 text-center mb-8">Connect your broker and get AI-driven trading signals.</p>
        
        {error && (
          <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg text-center">
            {error}
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={isLoggingIn}
          className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 hover:bg-gray-100 font-medium py-3 px-4 rounded-xl transition-all disabled:opacity-70"
        >
          <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="h-5 w-5" />
          {isLoggingIn ? 'Connecting...' : 'Continue with Google'}
          <ArrowRight className="h-4 w-4 ml-1 opacity-50" />
        </button>
        
        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500">
            By continuing, you agree to our Terms of Service and Privacy Policy.
            <br />For educational purposes only.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
