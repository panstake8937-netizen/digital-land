"use client";

import { useAuth } from '@/lib/AuthContext';
import { fetchApi } from '@/lib/api';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function Market() {
    const { user, refreshUser } = useAuth();
    const [platformState, setPlatformState] = useState<any>(null);
    const [amount, setAmount] = useState<number>(1);
    const [loading, setLoading] = useState(false);
    const [chartData, setChartData] = useState<any[]>([]);

    useEffect(() => {
        // Initial fetch
        fetchApi('/trade/info').then(data => {
            setPlatformState(data);
            setChartData(prev => [...prev, { time: new Date().toLocaleTimeString(), price: data.currentPriceInr }]);
        }).catch(console.error);

        const socket = io('http://127.0.0.1:5000');
        socket.on('price_update', (data) => {
            setPlatformState(data);
            setChartData(prev => {
                const newData = [...prev, { time: new Date().toLocaleTimeString(), price: data.currentPriceInr }];
                return newData.slice(-20); // Keep last 20 data points
            });
        });

        return () => { socket.disconnect(); };
    }, []);

    const handleTrade = async (type: 'buy' | 'sell') => {
        if (!user) return alert('Please login to trade');
        if (amount <= 0) return alert('Amount must be positive');

        setLoading(true);
        try {
            const endpoint = type === 'buy' ? '/trade/buy-platform' : '/trade/sell-platform';
            const res = await fetchApi(endpoint, {
                method: 'POST',
                body: JSON.stringify({ amountYard: Number(amount) })
            });
            alert(`${type === 'buy' ? 'Bought' : 'Sold'} successfully!`);
            await refreshUser();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (!platformState) return <div className="min-h-screen bg-black text-white p-8">Loading Market Data...</div>;

    const totalCost = (amount * platformState.currentPriceInr).toFixed(2);

    return (
        <main className="min-h-screen bg-black text-white p-4 md:p-8">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Left Col: Chart & Stats */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                        <div className="flex justify-between items-end mb-6">
                            <div>
                                <h1 className="text-2xl font-bold">Yard / INR</h1>
                                <p className="text-gray-400 text-sm">Digital Land Protocol</p>
                            </div>
                            <div className="text-right">
                                <div className="text-3xl font-mono text-green-400">₹{platformState.currentPriceInr.toFixed(2)}</div>
                                <p className="text-xs text-gray-500 mt-1">Live Algorithmic Pricing</p>
                            </div>
                        </div>
                        
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={chartData}>
                                    <XAxis dataKey="time" stroke="#4b5563" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis domain={['auto', 'auto']} stroke="#4b5563" fontSize={12} tickLine={false} axisLine={false} tickFormatter={value => `₹${value}`} />
                                    <Tooltip 
                                        contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', color: '#fff' }}
                                        itemStyle={{ color: '#34d399' }}
                                    />
                                    <Line type="monotone" dataKey="price" stroke="#00ff88" strokeWidth={2} dot={false} activeDot={{ r: 6 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                        <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                            <div className="text-gray-500 text-sm uppercase tracking-wider mb-2">Total Supply</div>
                            <div className="text-2xl font-mono">{platformState.totalSupply.toLocaleString()}</div>
                        </div>
                        <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl">
                            <div className="text-gray-500 text-sm uppercase tracking-wider mb-2">Remaining in Treasury</div>
                            <div className="text-2xl font-mono">{(platformState.totalSupply - platformState.circulatingSupply).toLocaleString()}</div>
                        </div>
                    </div>
                </div>

                {/* Right Col: Trade Panel */}
                <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl flex flex-col h-fit">
                    <h2 className="text-xl font-bold mb-6">Trade from Treasury</h2>

                    {user ? (
                        <div className="mb-6 p-4 bg-black rounded-lg border border-gray-800">
                            <div className="flex justify-between text-sm mb-2">
                                <span className="text-gray-500">Available INR</span>
                                <span className="font-mono">₹{user.balanceInr.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-500">Available Yard</span>
                                <span className="font-mono">{user.balanceYard} Yard</span>
                            </div>
                        </div>
                    ) : (
                        <div className="mb-6 p-4 bg-red-900/20 text-red-400 rounded border border-red-900/50 text-sm text-center">
                            Please login to trade.
                        </div>
                    )}

                    <div className="space-y-4 flex-1">
                        <div>
                            <label className="block text-gray-400 text-sm mb-1">Amount (Yard)</label>
                            <input 
                                type="number" 
                                min="1"
                                className="w-full bg-black border border-gray-700 rounded p-3 text-white focus:outline-none focus:border-green-500 font-mono text-xl"
                                value={amount}
                                onChange={e => setAmount(Number(e.target.value))}
                            />
                        </div>
                        <div className="p-4 bg-gray-800/50 rounded flex justify-between items-center">
                            <span className="text-gray-400 text-sm">Total Cost/Earned</span>
                            <span className="font-mono text-xl">₹{totalCost}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-8">
                        <button 
                            onClick={() => handleTrade('buy')}
                            disabled={loading || !user}
                            className="py-4 bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:hover:bg-green-500 text-black font-bold rounded-lg transition"
                        >
                            Buy Yard
                        </button>
                        <button 
                            onClick={() => handleTrade('sell')}
                            disabled={loading || !user}
                            className="py-4 bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:hover:bg-red-500 text-white font-bold rounded-lg transition"
                        >
                            Sell Yard
                        </button>
                    </div>
                </div>

            </div>
        </main>
    );
}
