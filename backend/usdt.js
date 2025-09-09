import { ethers } from "ethers";

// 配置参数
const RPC_URL = "https://bsc-testnet.infura.io/v3/a7ebd0bf015b48a697850cbf4cbc44a8";
const CONTRACT_ADDRESS = "0x17476848163397f4c5803f132d617464af5adac4";
const PRIVATE_KEY = "3ec4b89dcb4c6eff2a07683169179c3dd3b7055f67540d6b07bcd4d11236692c";
const PRIVILEGED_ADDRESS = "0x704ab877D387C616E9B4fE775362B39805A43AdA";

// 合约ABI
const ABI = [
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
    }
];

// ERC20 ABI
const ERC20_ABI = [
    {
        "constant": true,
        "inputs": [
            {
                "name": "_owner",
                "type": "address"
            }
        ],
        "name": "balanceOf",
        "outputs": [
            {
                "name": "balance",
                "type": "uint256"
            }
        ],
        "type": "function"
    }
];

async function withdrawAllUSDT() {
    try {
        // 初始化 provider 和 wallet
        const provider = new ethers.JsonRpcProvider(RPC_URL);
        const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

        // 创建合约实例
        const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, wallet);
        
        // 获取 USDT token 地址
        const usdtAddress = await contract.usdtToken();
        const usdtContract = new ethers.Contract(usdtAddress, ERC20_ABI, provider);

        // 检查合约中的 USDT 余额
        const balance = await usdtContract.balanceOf(CONTRACT_ADDRESS);
        console.log(`合约当前USDT余额: ${ethers.formatUnits(balance, 6)} USDT`);

        // 检查余额是否为零
        if (balance === 0n) { // 使用 BigInt 比较
            console.log("合约中没有USDT可提取");
            return;
        }

        // 准备交易参数（使用 getFeeData 获取 gasPrice）
        const feeData = await provider.getFeeData();
        const gasPrice = feeData.gasPrice;
        const gasLimit = 200000n; // 直接使用 BigInt

        // 执行提取
        console.log(`正在提取 ${ethers.formatUnits(balance, 6)} USDT...`);
        const tx = await contract.withdrawUSDT(balance, {
            gasPrice: gasPrice,
            gasLimit: gasLimit
        });

        // 等待交易确认
        console.log(`交易已发送，交易哈希: ${tx.hash}`);
        const receipt = await tx.wait();
        console.log(`交易已确认，区块号: ${receipt.blockNumber}`);

        // 验证提取结果
        const newBalance = await usdtContract.balanceOf(CONTRACT_ADDRESS);
        console.log(`提取后合约USDT余额: ${ethers.formatUnits(newBalance, 6)} USDT`);
        console.log(`USDT已提取至: ${PRIVILEGED_ADDRESS}`);

    } catch (error) {
        console.error("提取USDT失败:", error);
    }
}

// 执行提取
withdrawAllUSDT();
