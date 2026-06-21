import { Router, Request, Response } from 'express';
import { getPlatformState, savePlatformState, saveUser, getUserById, getUserByWallet, Transaction, PendingGift } from '../db';
import { authMiddleware } from '../middleware/auth';
import { updatePlatformPrice, calculateCurrentPrice } from '../pricing';
import crypto from 'crypto';

const router = Router();

router.get('/info', async (req: Request, res: Response): Promise<any> => {
    try {
        const state = await updatePlatformPrice();
        res.json(state);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/chart', (req: Request, res: Response): any => {
    const { timeframe } = req.query;
    const state = getPlatformState();
    const currentPrice = state.currentPriceInr;
    
    const dataPoints = [];
    let pointsCount = 24; 
    let volatility = 0.02; 
    
    if (timeframe === '5D') { pointsCount = 5 * 24; volatility = 0.05; }
    else if (timeframe === '1M') { pointsCount = 30; volatility = 0.10; }
    else if (timeframe === '6M') { pointsCount = 6 * 30; volatility = 0.20; }
    else if (timeframe === '1Y') { pointsCount = 12 * 30; volatility = 0.30; }
    else if (timeframe === 'ALL') { pointsCount = 365 * 2; volatility = 0.50; }

    let simulatedPrice = currentPrice * (1 - volatility); 
    const priceIncrement = (currentPrice - simulatedPrice) / pointsCount;

    const now = new Date();
    for (let i = pointsCount; i >= 0; i--) {
        const date = new Date(now.getTime());
        if (timeframe === '1D' || timeframe === '5D') {
            date.setHours(date.getHours() - i);
        } else {
            date.setDate(date.getDate() - i);
        }

        const noise = (Math.random() - 0.5) * (currentPrice * 0.01); 
        simulatedPrice += priceIncrement + noise;

        dataPoints.push({
            time: timeframe === '1D' || timeframe === '5D' ? date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : date.toLocaleDateString(),
            price: i === 0 ? currentPrice : Math.max(100, simulatedPrice),
            timestamp: date.getTime()
        });
    }

    res.json(dataPoints);
});

router.post('/buy-platform', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    const { amountYard } = req.body;

    if (!amountYard || amountYard <= 0) return res.status(400).json({ error: 'Invalid amount' });

    try {
        const user = getUserById(userId);
        if (!user) throw new Error('User not found');

        const state = getPlatformState();
        if (state.circulatingSupply + amountYard > state.totalSupply) {
            throw new Error('Not enough supply in treasury');
        }

        const currentPrice = state.currentPriceInr;
        const totalCost = currentPrice * amountYard;

        if (user.balanceInr < totalCost) {
            throw new Error('Insufficient INR balance');
        }

        user.balanceInr -= totalCost;
        user.balanceYard += amountYard;

        const newTx: Transaction = {
            id: crypto.randomUUID(),
            type: 'BUY_PLATFORM',
            amountYard,
            priceInr: currentPrice,
            timestamp: new Date().toISOString(),
            senderId: null,
            receiverId: user.id
        };
        user.transactions.push(newTx);
        saveUser(user);

        state.circulatingSupply += amountYard;
        state.currentPriceInr = calculateCurrentPrice(state.totalSupply, state.circulatingSupply, state.basePriceInr);
        savePlatformState(state);

        res.json({ success: true, newPrice: state.currentPriceInr, cost: totalCost });
    } catch (err: any) {
        res.status(400).json({ error: err.message });
    }
});

router.post('/sell-platform', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    const { amountYard } = req.body;

    if (!amountYard || amountYard <= 0) return res.status(400).json({ error: 'Invalid amount' });

    try {
        const user = getUserById(userId);
        if (!user || user.balanceYard < amountYard) throw new Error('Insufficient Yard balance');

        const state = getPlatformState();
        const currentPrice = state.currentPriceInr;
        const totalEarned = currentPrice * amountYard;

        user.balanceYard -= amountYard;
        user.balanceInr += totalEarned;

        const newTx: Transaction = {
            id: crypto.randomUUID(),
            type: 'SELL_PLATFORM',
            amountYard,
            priceInr: currentPrice,
            timestamp: new Date().toISOString(),
            senderId: user.id,
            receiverId: null
        };
        user.transactions.push(newTx);
        saveUser(user);

        state.circulatingSupply -= amountYard;
        state.currentPriceInr = calculateCurrentPrice(state.totalSupply, state.circulatingSupply, state.basePriceInr);
        savePlatformState(state);

        res.json({ success: true, newPrice: state.currentPriceInr, earned: totalEarned });
    } catch (err: any) {
        res.status(400).json({ error: err.message });
    }
});

// Create a pending gift request
router.post('/gift', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    const { receiverAddress, amountYard } = req.body;

    if (!amountYard || amountYard <= 0 || !receiverAddress) {
        return res.status(400).json({ error: 'Invalid parameters' });
    }

    try {
        const sender = getUserById(userId);
        if (!sender || sender.balanceYard < amountYard) throw new Error('Insufficient Yard balance');

        const receiver = getUserByWallet(receiverAddress);
        if (!receiver) throw new Error('Receiver wallet not found');
        
        if (sender.id === receiver.id) throw new Error('Cannot gift to yourself');

        // Deduct from sender immediately (Escrow)
        sender.balanceYard -= amountYard;
        
        // Add pending gift to receiver
        const giftId = crypto.randomUUID();
        const pendingGift: PendingGift = {
            id: giftId,
            senderId: sender.id,
            senderEmail: sender.email,
            amountYard,
            timestamp: new Date().toISOString()
        };
        
        if (!receiver.pendingGifts) receiver.pendingGifts = [];
        receiver.pendingGifts.push(pendingGift);

        saveUser(sender);
        saveUser(receiver);

        res.json({ success: true, message: 'Gift request sent! Waiting for receiver to accept.' });
    } catch (err: any) {
        res.status(400).json({ error: err.message });
    }
});

// Respond to a pending gift
router.post('/gift/respond', authMiddleware, async (req: Request, res: Response): Promise<any> => {
    const userId = (req as any).userId;
    const { giftId, action } = req.body; // action: 'accept' | 'decline'

    try {
        const receiver = getUserById(userId);
        if (!receiver) throw new Error('User not found');

        const giftIndex = receiver.pendingGifts.findIndex(g => g.id === giftId);
        if (giftIndex === -1) throw new Error('Gift request not found');

        const gift = receiver.pendingGifts[giftIndex];
        const sender = getUserById(gift.senderId);

        // Remove from pending
        receiver.pendingGifts.splice(giftIndex, 1);

        if (action === 'accept') {
            receiver.balanceYard += gift.amountYard;
            
            const state = getPlatformState();
            const newTx: Transaction = {
                id: gift.id,
                type: 'GIFT_RECEIVED',
                amountYard: gift.amountYard,
                priceInr: state.currentPriceInr,
                timestamp: new Date().toISOString(),
                senderId: gift.senderId,
                receiverId: receiver.id
            };
            
            receiver.transactions.push(newTx);
            
            if (sender) {
                sender.transactions.push({
                    ...newTx,
                    type: 'GIFT_SENT'
                });
                saveUser(sender);
            }
            saveUser(receiver);
            res.json({ success: true, message: 'Gift accepted successfully' });

        } else if (action === 'decline') {
            // Refund to sender
            if (sender) {
                sender.balanceYard += gift.amountYard;
                saveUser(sender);
            }
            saveUser(receiver);
            res.json({ success: true, message: 'Gift declined and refunded to sender' });
        } else {
            throw new Error('Invalid action');
        }

    } catch (err: any) {
        res.status(400).json({ error: err.message });
    }
});

export default router;
