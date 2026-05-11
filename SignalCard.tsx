import { Link } from 'react-router';
import { useAuth } from '../AuthContext';
import { logout } from '../firebase';
import { Activity, LogOut, Shield, User as UserIcon } from 'lucide-react';

export default function Navbar() {
  const { user, userRole } = useAuth();

  return (
    <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <Activity className="h-6 w-6 text-blue-500" />
            <Link to="/" className="text-xl font-bold tracking-tight text-white">
              Medistry<span className="text-blue-500">AI</span>
            </Link>
          </div>
          
          {user && (
            <div className="flex items-center gap-6">
              {userRole === 'admin' && (
                <Link to="/admin" className="flex items-center gap-2 text-sm font-medium text-gray-300 hover:text-white transition-colors">
                  <Shield className="h-4 w-4" />
                  Admin
                </Link>
              )}
              
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <UserIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">{user.email}</span>
                </div>
                <button 
                  onClick={logout}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-full transition-colors"
                  title="Logout"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
