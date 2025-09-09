import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

import Web3 from 'web3';
import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
  optionsSuccessStatus: 200
}));
app.use(express.json());

// 验证环境变量
const requiredEnvVars = ['BSC_RPC_URLS', 'CONTRACT_ADDRESS', 'BSC_PRIVATE_KEY', 'PORT'];
requiredEnvVars.forEach((varName) => {
  if (!process.env[varName]) {
    throw new Error(`${varName} is not defined in .env file`);
  }
});

const RPC_URLS = process.env.BSC_RPC_URLS.split(',');
let currentRpcIndex = 0;

console.log('Loaded environment variables:', {
  BSC_RPC_URLS: RPC_URLS,
  CONTRACT_ADDRESS: process.env.CONTRACT_ADDRESS,
  BSC_PRIVATE_KEY: '[hidden]',
  PORT: process.env.PORT
});

// Web3 配置
function createWsProvider() {
	return new Web3.providers.WebsocketProvider(RPC_URLS[currentRpcIndex], {
	  timeout: 1000,
	  reconnect: { auto: true, delay: 500, maxAttempts: 3 }, // 减少重连延迟到 500ms，限制尝试次数
	  clientConfig: { keepalive: true, keepaliveInterval: 5000 } // 更频繁的心跳检测
	});
  }

let wsProvider = createWsProvider();
const web3 = new Web3(wsProvider);
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS;

// NEAR 代币合约地址和 ABI
const NEAR_TOKEN_ADDRESS = '0x1Fa4a73a3F0133f0025378af00236f3aBDEE5D63';
const NEAR_TOKEN_ABI = [
  {
    "constant": false,
    "inputs": [
      { "name": "to", "type": "address" },
      { "name": "value", "type": "uint256" }
    ],
    "name": "transfer",
    "outputs": [{ "name": "", "type": "bool" }],
    "payable": false,
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "constant": true,
    "inputs": [],
    "name": "decimals",
    "outputs": [{ "name": "", "type": "uint8" }],
    "payable": false,
    "stateMutability": "view",
    "type": "function"
  },
  {
    "constant": true,
    "inputs": [{ "name": "account", "type": "address" }],
    "name": "balanceOf",
    "outputs": [{ "name": "", "type": "uint256" }],
    "payable": false,
    "stateMutability": "view",
    "type": "function"
  }
];

// 主合约 ABI（保持不变，与原代码一致）
const CONTRACT_ABI = [
	{
		"inputs": [
			{
				"internalType": "address[]",
				"name": "userAddresses",
				"type": "address[]"
			}
		],
		"name": "batchUpdateRewards",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "referrer",
				"type": "address"
			}
		],
		"name": "bindReferrer",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "deposit",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "releaseRewards",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "renounceOwnership",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"internalType": "bool",
				"name": "restrict",
				"type": "bool"
			}
		],
		"name": "restrictUser",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"internalType": "bool",
				"name": "isBlacklisted",
				"type": "bool"
			}
		],
		"name": "setWithdrawBlacklist",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "newOwner",
				"type": "address"
			}
		],
		"name": "transferOwnership",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "_usdtToken",
				"type": "address"
			},
			{
				"internalType": "address",
				"name": "_feeReceiver",
				"type": "address"
			},
			{
				"internalType": "address",
				"name": "initialOwner",
				"type": "address"
			}
		],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "owner",
				"type": "address"
			}
		],
		"name": "OwnableInvalidOwner",
		"type": "error"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "account",
				"type": "address"
			}
		],
		"name": "OwnableUnauthorizedAccount",
		"type": "error"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "totalDeposited",
				"type": "uint256"
			}
		],
		"name": "Deposited",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "newLevel",
				"type": "uint256"
			}
		],
		"name": "LevelUpgraded",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "previousOwner",
				"type": "address"
			},
			{
				"indexed": true,
				"internalType": "address",
				"name": "newOwner",
				"type": "address"
			}
		],
		"name": "OwnershipTransferred",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "address",
				"name": "referrer",
				"type": "address"
			}
		],
		"name": "ReferrerBound",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "staticReward",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "dynamicReward",
				"type": "uint256"
			}
		],
		"name": "RewardReleased",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "staticReward",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "dynamicReward",
				"type": "uint256"
			}
		],
		"name": "RewardsUpdated",
		"type": "event"
	},
	{
		"inputs": [],
		"name": "upgradeLevel",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"internalType": "uint256",
				"name": "newLevel",
				"type": "uint256"
			}
		],
		"name": "upgradeRootLevel",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "privilegedAddress",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "USDTWithdrawn",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "bool",
				"name": "restricted",
				"type": "bool"
			}
		],
		"name": "UserRestricted",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "withdraw",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "staticReward",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "dynamicReward",
				"type": "uint256"
			}
		],
		"name": "WithdrawAttempt",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "bool",
				"name": "isBlacklisted",
				"type": "bool"
			}
		],
		"name": "WithdrawBlacklistUpdated",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "netAmount",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "fee",
				"type": "uint256"
			}
		],
		"name": "WithdrawRequested",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "withdrawUSDT",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "DAY_IN_SECONDS",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "feeReceiver",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getAllReferralsTotalPerformance",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getDirectReferralsTotalPerformance",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getDirectReferralsWithDepositCount",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getDirectReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getGlobalDividend",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getLastWithdrawTime",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getLevel",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getPendingDynamicReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getPendingReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getPendingStaticReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getPerformanceByLevel",
		"outputs": [
			{
				"internalType": "uint256[10]",
				"name": "",
				"type": "uint256[10]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			},
			{
				"internalType": "uint256",
				"name": "level",
				"type": "uint256"
			}
		],
		"name": "getReferrals",
		"outputs": [
			{
				"internalType": "address[]",
				"name": "",
				"type": "address[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getReleasedReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getShareReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getStakeReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getTeamReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getTodayDynamicReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getTodayStaticReward",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "getTotalDeposited",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getTotalReleasable",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getUsdtBalance",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getWithdrawableAmount",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "getWithdrawn",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "hasWithdrawnInLast24Hours",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "user",
				"type": "address"
			}
		],
		"name": "isBlacklisted",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "levelRequirements",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "owner",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "privilegedAddress",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "referrals",
		"outputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"name": "restrictedUsers",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "totalDeposited",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "totalStaticRewards",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "usdtToken",
		"outputs": [
			{
				"internalType": "contract IERC20",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"name": "users",
		"outputs": [
			{
				"internalType": "address",
				"name": "referrer",
				"type": "address"
			},
			{
				"internalType": "address",
				"name": "rootReferrer",
				"type": "address"
			},
			{
				"internalType": "uint256",
				"name": "totalDeposit",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "staticRewardReleased",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "dynamicRewardReleased",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "withdrawnAmount",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "lastUpdateTime",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "pendingStaticReward",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "pendingDynamicReward",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "level",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "usdtBalance",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "lastWithdrawTime",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "WITHDRAW_FEE",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "",
				"type": "address"
			}
		],
		"name": "withdrawBlacklist",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
];

// 定期检查 WebSocket 连接状态
setInterval(async () => {
  if (!wsProvider.connected) {
    console.warn('WebSocket disconnected, attempting to reconnect...');
    await switchToNextRpc();
    await initializeContract();
    await listenToContractEvents();
  }
}, 30000);

// 初始化合约
let contract;
let nearTokenContract;
let nearDecimals;
let usdtDecimals;
async function initializeContract() {
  try {
    await waitForWebSocketConnection();
    contract = new web3.eth.Contract(CONTRACT_ABI, CONTRACT_ADDRESS);
    nearTokenContract = new web3.eth.Contract(NEAR_TOKEN_ABI, NEAR_TOKEN_ADDRESS);

    nearDecimals = await nearTokenContract.methods.decimals().call();
    usdtDecimals = await new web3.eth.Contract([
      { "constant": true, "inputs": [], "name": "decimals", "outputs": [{ "name": "", "type": "uint8" }], "payable": false, "stateMutability": "view", "type": "function" }
    ], '0x55d398326f99059fF775485246999027B3197955').methods.decimals().call();

    console.log('Contracts initialized successfully', { nearDecimals, usdtDecimals });

    const code = await web3.eth.getCode(CONTRACT_ADDRESS);
    if (code === '0x') {
      throw new Error(`No contract found at address: ${CONTRACT_ADDRESS}`);
    }
    console.log('Contract code verified at:', CONTRACT_ADDRESS);
  } catch (error) {
    console.error('Contract initialization failed:', error);
    throw error;
  }
}

// 等待 WebSocket 连接
async function waitForWebSocketConnection(maxRetries = 3, retryDelay = 5000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await new Promise((resolve, reject) => {
        if (wsProvider.connected) {
          resolve();
        } else {
          wsProvider.once('connect', () => {
            console.log(`WebSocket connected to ${RPC_URLS[currentRpcIndex]}`);
            resolve();
          });
          wsProvider.once('error', (error) => {
            console.error(`WebSocket connection error (attempt ${attempt}):`, error);
            reject(error);
          });
          setTimeout(() => reject(new Error('WebSocket connection timeout')), 10000);
        }
      });
    } catch (error) {
      console.warn(`Connection attempt ${attempt} failed: ${error.message}`);
      if (attempt === maxRetries) {
        await switchToNextRpc();
        attempt = 0; // 重置尝试次数
      } else {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
      }
    }
  }
}

// 切换到下一个 RPC
async function switchToNextRpc() {
  currentRpcIndex = (currentRpcIndex + 1) % RPC_URLS.length;
  console.log(`Switching to next RPC: ${RPC_URLS[currentRpcIndex]}`);
  wsProvider = createWsProvider();
  web3.setProvider(wsProvider);
}

// 内存存储
const withdrawEvents = new Map();
const withdrawRequests = new Map();

// 监听合约事件
async function listenToContractEvents() {
  try {
    if (!contract) {
      throw new Error('Contract not initialized');
    }
    console.log('Starting event listener for WithdrawRequested');

    const subscription = await web3.eth.subscribe('logs', {
      address: CONTRACT_ADDRESS,
      topics: ['0xd72eb5d043f24a0168ae744d5c44f9596fd673a26bf74d9646bff4b844882d14'],
      fromBlock: 'latest'
    });

    subscription.on('data', async (log) => {
      try {
        const decodedLog = web3.eth.abi.decodeLog(
          [
            { type: 'address', name: 'user', indexed: true },
            { type: 'uint256', name: 'netAmount' },
            { type: 'uint256', name: 'fee' }
          ],
          log.data,
          log.topics.slice(1)
        );

        const address = decodedLog.user.toLowerCase();
        const netAmount = decodedLog.netAmount;
        console.log(`Withdraw requested by ${address} for ${netAmount} USDT`);

        withdrawEvents.set(address, {
          amount: netAmount,
          blockNumber: log.blockNumber,
          timestamp: Date.now()
        });

        if (withdrawRequests.has(address)) {
          await processWithdraw(address);
        }
      } catch (decodeError) {
        console.error('Failed to decode log:', decodeError);
      }
    });

    subscription.on('error', (error) => {
      console.error('Event subscription error:', error);
      setTimeout(listenToContractEvents, 5000);
    });

    subscription.on('connected', (subscriptionId) => {
      console.log('Subscription connected with ID:', subscriptionId);
    });

    wsProvider.on('close', () => {
      console.error('WebSocket connection closed, attempting to reconnect...');
      subscription.unsubscribe(() => {
        console.log('Subscription unsubscribed due to WebSocket close');
        listenToContractEvents();
      });
    });

    wsProvider.on('error', (error) => {
      console.error('WebSocket provider error:', error);
    });
  } catch (error) {
    console.error('Failed to start event listener:', error);
    setTimeout(listenToContractEvents, 5000);
  }
}

// API 接收前端请求
app.post('/api/withdraw', async (req, res) => {
  const { address, bscAddress } = req.body;

  if (!web3.utils.isAddress(address)) {
    return res.status(400).json({ error: 'Invalid sender BSC address format' });
  }
  if (!web3.utils.isAddress(bscAddress)) {
    return res.status(400).json({ error: 'Invalid BSC address format for NEAR withdrawal' });
  }

  const lowerAddress = address.toLowerCase();
  console.log(`Received withdraw request from ${lowerAddress} to BSC address ${bscAddress}`);

  try {
    if (withdrawRequests.has(lowerAddress)) {
      return res.status(429).json({ error: 'Withdraw request already pending' });
    }

    if (!contract) {
      throw new Error('Contract not initialized');
    }

    let withdrawable;
    try {
      withdrawable = await contract.methods.getWithdrawableAmount(lowerAddress).call();
      console.log(`Withdrawable amount for ${lowerAddress}: ${withdrawable}`);
    } catch (contractError) {
      console.error(`Failed to fetch withdrawable amount for ${lowerAddress}:`, contractError);
      const event = withdrawEvents.get(lowerAddress);
      if (event) {
        withdrawable = event.amount;
        console.log(`Using event amount as fallback: ${withdrawable}`);
      } else {
        withdrawRequests.delete(lowerAddress);
        return res.status(503).json({ error: 'Unable to fetch withdrawable amount, please try again later' });
      }
    }

    if (BigInt(withdrawable) <= 0) {
      withdrawRequests.delete(lowerAddress);
      return res.status(400).json({ error: 'No withdrawable amount available' });
    }

    withdrawRequests.set(lowerAddress, {
      bscAddress,
      timestamp: Date.now()
    });

    if (!withdrawEvents.has(lowerAddress)) {
      console.log(`No event detected, setting withdraw event for ${lowerAddress}`);
      withdrawEvents.set(lowerAddress, {
        amount: withdrawable,
        blockNumber: await web3.eth.getBlockNumber(),
        timestamp: Date.now()
      });
    }

    const result = await processWithdraw(lowerAddress);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.status(200).json({ message: 'Withdraw request processed successfully', txId: result.txId });
  } catch (error) {
    console.error('Withdraw API error:', error.message);
    withdrawRequests.delete(lowerAddress);
    res.status(500).json({ error: 'Internal server error, please try again later' });
  }
});

// 处理提现逻辑
async function processWithdraw(address) {
  const event = withdrawEvents.get(address);
  const request = withdrawRequests.get(address);

  if (!event || !request) {
    console.log(`Skipping withdraw for ${address}: event=${!!event}, request=${!!request}`);
    withdrawEvents.delete(address);
    withdrawRequests.delete(address);
    return { success: false, error: 'Withdraw request or event missing' };
  }

  try {
    const account = web3.eth.accounts.privateKeyToAccount(process.env.BSC_PRIVATE_KEY);
    web3.eth.accounts.wallet.add(account);

    const amountInUSDT = parseFloat(web3.utils.fromWei(event.amount,'ether'));
    if (isNaN(amountInUSDT) || amountInUSDT <= 0) {
      throw new Error('Invalid USDT amount');
    }

    const exchangeRate = await fetchExchangeRate();
    const amountInNear = web3.utils.toWei((amountInUSDT / exchangeRate).toString(), 'ether');

    const nearBalance = await nearTokenContract.methods.balanceOf(account.address).call();
    console.log(`NEAR balance available: ${web3.utils.fromWei(nearBalance, nearDecimals === 18 ? 'ether' : 'mwei')}, required: ${web3.utils.fromWei(amountInNear, nearDecimals === 18 ? 'ether' : 'mwei')}`);
    if (BigInt(nearBalance) < BigInt(amountInNear)) {
      console.error(`Insufficient NEAR balance for ${request.bscAddress}`);
      withdrawEvents.delete(address);
      withdrawRequests.delete(address);
      return { success: false, error: 'Insufficient NEAR balance on server' };
    }

    const txData = nearTokenContract.methods.transfer(request.bscAddress, amountInNear).encodeABI();
    const gas = await web3.eth.estimateGas({
      from: account.address,
      to: NEAR_TOKEN_ADDRESS,
      data: txData
    });

    const tx = {
      from: account.address,
      to: NEAR_TOKEN_ADDRESS,
      gas,
      data: txData,
	  gasPrice: await web3.eth.getGasPrice(), // 动态获取 gas 价格
    };

    const signedTx = await web3.eth.accounts.signTransaction(tx, process.env.BSC_PRIVATE_KEY);
    const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);

    console.log(`Transferred ${web3.utils.fromWei(amountInNear, nearDecimals === 18 ? 'ether' : 'mwei')} NEAR to ${request.bscAddress}, tx: ${receipt.transactionHash}`);

    withdrawEvents.delete(address);
    withdrawRequests.delete(address);
    return { success: true, txId: receipt.transactionHash };
  } catch (error) {
    console.error(`Transfer failed for ${request.bscAddress}:`, error.message);
    withdrawEvents.delete(address);
    withdrawRequests.delete(address);
    return { success: false, error: 'Transfer failed, please try again later' };
  }
}

// 获取 NEAR/USDT 汇率
async function fetchExchangeRate() {
  try {
    const response = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=NEARUSDT', { timeout: 5000 });
    if (!response.ok) throw new Error('Binance API request failed');
    const data = await response.json();
    if (!data.price) throw new Error('Invalid Binance response');
    const rate = parseFloat(data.price);
    if (isNaN(rate) || rate <= 0) throw new Error('Invalid exchange rate');
    return rate;
  } catch (error) {
    console.error('Binance API error:', error.message);
    return await fetchBackupRate();
  }
}

async function fetchBackupRate() {
  try {
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=near&vs_currencies=usdt', { timeout: 5000 });
    if (!response.ok) throw new Error('CoinGecko API request failed');
    const data = await response.json();
    if (!data.near?.usdt) throw new Error('Invalid CoinGecko response');
    const rate = data.near.usdt;
    if (isNaN(rate) || rate <= 0) throw new Error('Invalid backup exchange rate');
    return rate;
  } catch (error) {
    console.error('CoinGecko API error:', error.message);
    return 2.5; // 默认汇率
  }
}

// 启动服务
async function startServer() {
  let retries = 0;
  const maxRetries = 5;
  while (retries < maxRetries) {
    try {
      await initializeContract();
      await listenToContractEvents();
      const port = process.env.PORT || 3000;
      app.listen(port, () => {
        console.log(`Server running on port ${port}`);
      });
      return;
    } catch (error) {
      retries++;
      console.error(`Server startup failed (attempt ${retries}/${maxRetries}):`, error.message);
      if (retries === maxRetries) {
        console.error('Max retries reached, server failed to start');
        process.exit(1);
      }
      await switchToNextRpc();
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}

startServer();