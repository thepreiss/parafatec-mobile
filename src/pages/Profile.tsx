import React from 'react';
import { useAuth } from '../store/AuthContext';
import { GlassCard } from '../components/ui/GlassCard';
import { LogOut, User, Mail, Shield } from 'lucide-react';

const Profile: React.FC = () => {
    const { user, logout } = useAuth();

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-black tracking-tight">Meu Perfil</h1>
            
            <GlassCard className="p-6 flex flex-col items-center gap-4 text-center">
                <div className="w-24 h-24 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue border-2 border-apple-blue/10">
                    <User size={48} />
                </div>
                <div>
                    <h2 className="text-xl font-bold">{user?.displayName || 'Operador'}</h2>
                    <p className="text-sm text-apple-gray">{user?.email}</p>
                </div>
            </GlassCard>

            <div className="space-y-3">
                <GlassCard className="p-4 flex items-center gap-4">
                    <Mail className="text-apple-blue" size={20} />
                    <div className="text-left">
                        <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">E-mail</p>
                        <p className="font-medium">{user?.email}</p>
                    </div>
                </GlassCard>
                <GlassCard className="p-4 flex items-center gap-4">
                    <Shield className="text-apple-blue" size={20} />
                    <div className="text-left">
                        <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">Função</p>
                        <p className="font-medium text-green-500">Operador Autorizado</p>
                    </div>
                </GlassCard>
            </div>

            <button 
                onClick={() => logout()}
                className="w-full py-4 rounded-2xl bg-red-500/10 text-red-500 font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
                <LogOut size={20} /> Sair da Conta
            </button>
        </div>
    );
};

export default Profile;
