import { Router, Request, Response } from 'express';
import { getUserById, saveUser } from '../db';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.get('/', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    try {
        const user = getUserById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        
        res.json({
            id: user.id,
            email: user.email,
            walletAddress: user.walletAddress,
            balanceYard: user.balanceYard,
            balanceInr: user.balanceInr,
            pendingGifts: user.pendingGifts || []
        });
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/history', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    try {
        const user = getUserById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        
        const sortedTx = user.transactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        res.json(sortedTx);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/deposit-inr', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    const { amount } = req.body;
    
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

    try {
        const user = getUserById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        user.balanceInr += amount;
        saveUser(user);

        res.json({ message: 'Deposited successfully', balanceInr: user.balanceInr });
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

export default router;
