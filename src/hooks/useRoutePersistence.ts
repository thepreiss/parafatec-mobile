import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';

export const useRoutePersistence = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, loading } = useAuth();
    const restoredRef = useRef(false);

    // Save current route to localStorage on every change (except /login)
    useEffect(() => {
        if (location.pathname !== '/login') {
            localStorage.setItem('parafatec_last_route', location.pathname);
        }
    }, [location.pathname]); // Only depend on pathname string, not full location object

    // Restore route only once on initial load after auth is resolved
    useEffect(() => {
        if (loading || !user || restoredRef.current) return;
        
        restoredRef.current = true;
        
        const lastRoute = localStorage.getItem('parafatec_last_route');
        
        // Only navigate if we are currently at root and have a valid last route
        if (location.pathname === '/' && lastRoute && lastRoute !== '/' && lastRoute !== '/login') {
            console.log('[RoutePersistence] Restoring last route:', lastRoute);
            navigate(lastRoute, { replace: true });
        }
    }, [loading, user, location.pathname, navigate]);
};
