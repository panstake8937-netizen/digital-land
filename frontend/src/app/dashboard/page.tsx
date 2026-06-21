"use client";

import { useAuth } from '@/lib/AuthContext';
import { fetchApi } from '@/lib/api';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function Dashboard() {
    const { user, loading, refreshUser } = useAuth();
    const router = useRouter();
    const [history, setHistory] = useState<any[]>([]);

    const [initialLoad, setInitialLoad] = useState(true);

    useEffect(() => {
        if (!loading && !user) {
            router.push('/auth/login');
        } else if (user && initialLoad) {
            setInitialLoad(false);
            refreshUser();
            fetchApi('/wallet/history').then(setHistory).catch(console.error);
        }
    }, [user, loading, router, initialLoad]);

    const handleDeposit = async () => {
        try {
            await fetchApi('/wallet/deposit-inr', {
                method: 'POST',
                body: JSON.stringify({ amount: 10000 })
            });
            await refreshUser();
            alert('Mock INR deposited!');
        } catch (err: any) {
            alert(err.message);
        }
    };

    const handleGiftResponse = async (giftId: string, action: 'accept' | 'decline') => {
        try {
            await fetchApi('/trade/gift/respond', {
                method: 'POST',
                body: JSON.stringify({ giftId, action })
            });
            await refreshUser();
            fetchApi('/wallet/history').then(setHistory);
            alert(`Gift ${action}ed successfully!`);
        } catch (err: any) {
            alert(err.message);
        }
    };

    if (loading) return <div className="min-h-screen bg-black text-white p-8">Loading...</div>;
    
    if (!user) {
        return null; // Redirecting
    }

    return (
        <main className="min-h-screen bg-black text-white p-4 md:p-8">
            <div className="max-w-5xl mx-auto space-y-8">
                <div className="flex justify-between items-center">
                    <h1 className="text-3xl font-bold">Wallet Dashboard</h1>
                    <Link href="/" className="text-gray-400 hover:text-white">&larr; Home</Link>
                </div>

                {/* Pending Gifts Notification */}
                {user.pendingGifts && user.pendingGifts.length > 0 && (
                    <div className="bg-yellow-900/30 border border-yellow-500/50 rounded-2xl p-6 mb-8 shadow-[0_0_15px_rgba(234,179,8,0.1)]">
                        <h3 className="text-yellow-500 font-bold text-xl mb-4 flex items-center">
                            <span className="mr-2">🎁</span> Pending Gift Requests
                        </h3>
                        <div className="space-y-4">
                            {user.pendingGifts.map((gift: any) => (
                                <div key={gift.id} className="bg-black/50 border border-yellow-900/50 p-4 rounded-lg flex justify-between items-center">
                                    <div>
                                        <p className="font-semibold">{gift.senderEmail} sent you</p>
                                        <p className="text-2xl font-mono text-yellow-400">{gift.amountYard} Yard</p>
                                    </div>
                                    <div className="space-x-3">
                                        <button 
                                            onClick={() => handleGiftResponse(gift.id, 'accept')}
                                            className="px-6 py-2 bg-green-500 hover:bg-green-400 text-black font-bold rounded-lg transition"
                                        >
                                            Accept
                                        </button>
                                        <button 
                                            onClick={() => handleGiftResponse(gift.id, 'decline')}
                                            className="px-6 py-2 bg-red-900/50 hover:bg-red-900 text-red-200 font-bold rounded-lg transition border border-red-800"
                                        >
                                            Decline
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                        <h2 className="text-gray-500 text-sm uppercase tracking-wider mb-2">Fiat Balance</h2>
                        <div className="text-4xl font-mono mb-4 text-green-400">₹{user.balanceInr.toFixed(2)}</div>
                        <button onClick={handleDeposit} className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-sm rounded font-semibold transition">
                            + Deposit Mock INR
                        </button>
                    </div>

                    <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                        <h2 className="text-gray-500 text-sm uppercase tracking-wider mb-2">Digital Land Balance</h2>
                        <div className="text-4xl font-mono mb-4">{user.balanceYard} <span className="text-sm text-gray-500">Yard</span></div>
                        <div className="flex gap-2">
                            <Link href="/market" className="flex-1 text-center py-2 bg-green-500 hover:bg-green-600 text-black text-sm rounded font-bold transition">Trade</Link>
                            <Link href="/gift" className="flex-1 text-center py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded font-bold transition">Gift Yard</Link>
                        </div>
                    </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                    <h2 className="text-xl font-bold mb-2">Wallet Identity</h2>
                    <p className="text-sm text-gray-500 mb-4">Share this address to receive Yards</p>
                    <div className="bg-black border border-gray-800 p-4 rounded font-mono text-green-400 text-center break-all">
                        {user.walletAddress}
                    </div>
                </div>

                <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                    <h2 className="text-xl font-bold mb-6">Transaction History</h2>
                    {history.length === 0 ? (
                        <p className="text-gray-500 text-center py-8">No transactions yet.</p>
                    ) : (
                        <div className="space-y-4">
                            {history.map((tx: any) => (
                                <div key={tx.id} className="flex justify-between items-center border-b border-gray-800 pb-4">
                                    <div>
                                        <div className="font-semibold">{tx.type.replace('_', ' ')}</div>
                                        <div className="text-xs text-gray-500">{new Date(tx.timestamp).toLocaleString()}</div>
                                    </div>
                                    <div className={`font-mono font-bold ${tx.type.includes('BUY') || tx.type.includes('RECEIVED') ? 'text-green-400' : 'text-red-400'}`}>
                                        {tx.type.includes('BUY') || tx.type.includes('RECEIVED') ? '+' : '-'}{tx.amountYard} Yard
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
}
