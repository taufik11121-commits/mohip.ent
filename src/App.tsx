import { useState, useEffect } from 'react';
import { User, UserRole } from './types';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Sales from './components/Sales';
import Clients from './components/Clients';
import Reports from './components/Reports';
import AdminHistory from './components/AdminHistory';
import UserManagement from './components/UserManagement';
import Profile from './components/Profile';
import { LayoutDashboard, Package, ShoppingCart, Users, FileText, History, LogOut, Menu, X, UserCog, User as UserIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard user={user} />;
      case 'inventory': return <Inventory user={user} />;
      case 'sales': return <Sales user={user} />;
      case 'clients': return <Clients user={user} />;
      case 'reports': return <Reports user={user} />;
      case 'history': return <AdminHistory user={user} />;
      case 'users': return <UserManagement currentUser={user} />;
      case 'profile': return <Profile user={user} onUpdate={handleLogin} />;
      default: return <Dashboard user={user} />;
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'user'] },
    { id: 'inventory', label: 'Inventory', icon: Package, roles: ['admin', 'user'] },
    { id: 'sales', label: 'Sales Ledger', icon: ShoppingCart, roles: ['admin', 'user'] },
    { id: 'clients', label: 'Clients', icon: Users, roles: ['admin', 'user'] },
    { id: 'reports', label: 'Reports', icon: FileText, roles: ['admin', 'user'] },
    { id: 'profile', label: 'My Profile', icon: UserIcon, roles: ['admin', 'user'] },
    { id: 'users', label: 'User Management', icon: UserCog, roles: ['admin'], superOnly: true },
    { id: 'history', label: 'Admin History', icon: History, roles: ['admin'], superOnly: true },
  ];

  const filteredNavItems = navItems.filter(item => {
    // Check role first
    const hasRole = item.roles.includes(user.role);
    if (!hasRole) return false;

    // Check superadmin restriction
    if ((item as any).superOnly && user.username !== 'ME02') return false;

    // Check granular permissions
    if (user.permissions) {
      try {
        const allowedPages = JSON.parse(user.permissions);
        if (!allowedPages.includes(item.id)) return false;
      } catch (e) {
        // If invalid JSON, default to no access for safety
        return false;
      }
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-stone-50 flex">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 260 : 80 }}
        className="bg-zinc-900 text-zinc-100 flex flex-col border-r border-zinc-800 sticky top-0 h-screen z-20 no-print"
      >
        <div className="p-6 flex items-center justify-between">
          {isSidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-3"
            >
              <img 
                src="/logo.png" 
                alt="Logo" 
                className="w-8 h-8 object-contain" 
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <h1 className="font-serif italic text-xl font-bold tracking-tight text-emerald-400">
                Mohip Ent.
              </h1>
            </motion.div>
          )}
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-1 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          {filteredNavItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all ${
                currentPage === item.id 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                  : 'hover:bg-zinc-800 text-zinc-400'
              }`}
            >
              <item.icon size={20} />
              {isSidebarOpen && <span className="font-medium">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-zinc-800">
          <div className={`flex items-center gap-3 px-3 py-3 ${isSidebarOpen ? '' : 'justify-center'}`}>
            {isSidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate text-emerald-400">{user.full_name || user.username}</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest truncate">{user.designation || user.role}</p>
              </div>
            )}
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-red-500/10 hover:text-red-400 rounded-lg transition-colors shrink-0"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-stone-200 flex items-center px-8 sticky top-0 z-10 no-print">
          <h2 className="text-lg font-medium text-stone-800 capitalize">
            {navItems.find(i => i.id === currentPage)?.label}
          </h2>
        </header>

        <div className="p-8 overflow-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
