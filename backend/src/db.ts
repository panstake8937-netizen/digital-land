import fs from 'fs';
import path from 'path';

const dataDir = path.join(process.cwd(), 'src', 'data');
const usersDir = path.join(dataDir, 'users');
const platformStatePath = path.join(dataDir, 'platformState.json');

// Ensure directories exist
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(usersDir)) fs.mkdirSync(usersDir, { recursive: true });

export interface Transaction {
    id: string;
    type: string;
    amountYard: number;
    priceInr: number;
    timestamp: string;
    senderId: string | null;
    receiverId: string | null;
}

export interface PendingGift {
    id: string;
    senderId: string;
    senderEmail: string;
    amountYard: number;
    timestamp: string;
}

export interface User {
    id: string;
    email: string; // The filename will be email.json
    passwordHash: string;
    mnemonicHash: string;
    walletAddress: string;
    balanceYard: number;
    balanceInr: number;
    createdAt: string;
    transactions: Transaction[];
    pendingGifts: PendingGift[];
}

export interface PlatformState {
    totalSupply: number;
    circulatingSupply: number;
    basePriceInr: number;
    currentPriceInr: number;
}

// Global state functions
export const getPlatformState = (): PlatformState => {
    try {
        const data = fs.readFileSync(platformStatePath, 'utf-8');
        return JSON.parse(data) as PlatformState;
    } catch {
        // Default
        return {
            totalSupply: 10000000,
            circulatingSupply: 0,
            basePriceInr: 100.0,
            currentPriceInr: 100.0
        };
    }
};

export const savePlatformState = (state: PlatformState): void => {
    fs.writeFileSync(platformStatePath, JSON.stringify(state, null, 2), 'utf-8');
};

// User functions
export const getUserByEmail = (email: string): User | null => {
    const filePath = path.join(usersDir, `${email}.json`);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as User;
};

export const getUserById = (id: string): User | null => {
    const files = fs.readdirSync(usersDir);
    for (const file of files) {
        if (file.endsWith('.json')) {
            const user = JSON.parse(fs.readFileSync(path.join(usersDir, file), 'utf-8')) as User;
            if (user.id === id) return user;
        }
    }
    return null;
};

export const getUserByWallet = (walletAddress: string): User | null => {
    const files = fs.readdirSync(usersDir);
    for (const file of files) {
        if (file.endsWith('.json')) {
            const user = JSON.parse(fs.readFileSync(path.join(usersDir, file), 'utf-8')) as User;
            if (user.walletAddress === walletAddress) return user;
        }
    }
    return null;
};

export const saveUser = (user: User): void => {
    const filePath = path.join(usersDir, `${user.email}.json`);
    fs.writeFileSync(filePath, JSON.stringify(user, null, 2), 'utf-8');
};
