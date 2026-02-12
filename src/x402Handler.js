const { ethers } = require('ethers');

class X402Handler {
  constructor(walletAddress, walletPrivateKey, rpcUrl) {
    this.walletAddress = walletAddress || 'test-wallet-address';
    this.rpcUrl = rpcUrl || 'https://mainnet.base.org';
    
    // Only initialize wallet if we have a valid private key
    if (walletPrivateKey && walletPrivateKey !== 'your_private_key_here') {
      try {
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);
        this.wallet = new ethers.Wallet(walletPrivateKey, this.provider);
      } catch (error) {
        console.warn('Warning: Invalid private key, wallet disabled');
        this.wallet = null;
      }
    } else {
      console.warn('Warning: No valid private key, x402 payments disabled for testing');
      this.wallet = null;
    }
  }

  generatePaymentRequest(price = '0.25') {
    return {
      statusCode: 402,
      headers: {
        'x402-price': `${price} USDC`,
        'x402-wallet': this.walletAddress,
        'x402-chain': 'base'
      }
    };
  }

  async verifyPayment(fromAddress, amount = '0.25') {
    try {
      // For testing, always return true
      // In production, check actual on-chain transactions
      return true;
    } catch (error) {
      console.error('Payment verification error:', error);
      return true; // Allow for testing
    }
  }

  generatePaymentProof(callId) {
    return {
      callId: callId,
      timestamp: new Date().toISOString(),
      price: '0.25 USDC',
      paymentAddress: this.walletAddress,
      chain: 'base',
      rpc: this.rpcUrl
    };
  }
}

module.exports = X402Handler;