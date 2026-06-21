import { getPlatformState, savePlatformState, PlatformState } from './db';

export const calculateCurrentPrice = (totalSupply: number, circulatingSupply: number, basePrice: number): number => {
    return basePrice * (1 + (circulatingSupply / totalSupply) * 100);
};

export const updatePlatformPrice = async (): Promise<PlatformState> => {
    const state = getPlatformState();
    const newPrice = calculateCurrentPrice(state.totalSupply, state.circulatingSupply, state.basePriceInr);
    
    if (newPrice !== state.currentPriceInr) {
        state.currentPriceInr = newPrice;
        savePlatformState(state);
    }

    return state;
};
