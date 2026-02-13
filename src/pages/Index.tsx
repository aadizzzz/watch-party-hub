import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '@/context/RoomContext';
import Landing from './Landing';

const Index = () => {
    const { room, loading } = useRoom();
    const navigate = useNavigate();

    useEffect(() => {
        if (room && !loading) {
            navigate('/room');
        }
    }, [room, loading, navigate]);

    return <Landing />;
};

export default Index;
