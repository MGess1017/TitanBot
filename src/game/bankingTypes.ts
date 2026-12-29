export type BankRaidReceipt = {
    id: string;
    at: number;
    actorId: string;
    attacker: string;
    target: string;
    kind: "bank" | "wallet";
    success: boolean;
    amount: number;
    chance: number;
};

export type PersonalRaidState = {
    enabled: boolean;
    bankReadyAt: number;
    walletReadyAt: number;
    history: BankRaidReceipt[];
};

export type ClanBankState = {
    guildId: string;
    balance: number;
    enabled: boolean;
    bankReadyAt: number;
    history: BankRaidReceipt[];
    transfers?: Array<{ id: string; at: number; actorId: string; direction: "deposit" | "withdraw"; amount: number }>;
};
