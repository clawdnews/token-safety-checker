const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const TokenAnalyzer = require('./analyzer');
const X402Handler = require('./x402Handler');

const app = express();
const analyzer = new TokenAnalyzer(process.env.ETHERSCAN_API_KEY);
const x402Handler = new X402Handler(
  process.env.WALLET_ADDRESS,
  process.env.PRIVATE_KEY,
  process.env.BASE_RPC
);

app.use(cors());
app.use(bodyParser.json());

let apiMetrics = {
  totalCalls: 0,
  successfulCalls: 0,
  failedCalls: 0,
  revenue: 0,
  totalPayments: []
};

// MAIN ENDPOINT: Check token safety with x402 payment
app.post('/api/v1/check-token', async (req, res) => {
  const { contractAddress, paymentProof } = req.body;
  const callId = `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  if (!contractAddress || contractAddress.length !== 42) {
    return res.status(400).json({
      error: 'Invalid contract address',
      x402PaymentRequired: true,
      price: '0.25 USDC',
      paymentAddress: process.env.WALLET_ADDRESS,
      chain: 'base'
    });
  }

  try {
    // If no payment proof, request payment
    if (!paymentProof) {
      return res.status(402).json({
        error: 'Payment Required',
        x402PaymentRequired: true,
        price: '0.25 USDC',
        paymentAddress: process.env.WALLET_ADDRESS,
        chain: 'base',
        rpc: process.env.BASE_RPC,
        message: 'Send 0.25 USDC to the payment address to use this service',
        callId: callId
      });
    }

    // Verify payment was made
    const paymentValid = await x402Handler.verifyPayment(contractAddress);
    
    if (!paymentValid) {
      apiMetrics.failedCalls++;
      return res.status(402).json({
        error: 'Payment not received',
        x402PaymentRequired: true,
        price: '0.25 USDC',
        paymentAddress: process.env.WALLET_ADDRESS
      });
    }

    // Analyze token
    const result = await analyzer.analyzeToken(contractAddress);

    // Record metrics
    apiMetrics.totalCalls++;
    apiMetrics.successfulCalls++;
    apiMetrics.revenue += 0.25;
    apiMetrics.totalPayments.push({
      callId: callId,
      timestamp: new Date().toISOString(),
      amount: '0.25 USDC',
      success: true
    });

    // Return result
    return res.json({
      ...result,
      price: '€0.25 USDC',
      paymentAddress: process.env.WALLET_ADDRESS,
      chain: 'base',
      callId: callId,
      x402Verified: true
    });

  } catch (error) {
    apiMetrics.failedCalls++;
    console.error('Error analyzing token:', error);
    return res.status(500).json({
      error: 'Analysis failed',
      message: error.message,
      callId: callId
    });
  }
});

// Payment info endpoint (for agents to get payment details)
app.get('/api/v1/payment-info', (req, res) => {
  return res.json({
    price: '0.25 USDC',
    paymentAddress: process.env.WALLET_ADDRESS,
    chain: 'base',
    rpc: process.env.BASE_RPC,
    paymentMethod: 'x402',
    description: 'HTTP 402 Payment Required for token safety checks'
  });
});

// Metrics endpoint
app.get('/api/v1/metrics', (req, res) => {
  return res.json({
    ...apiMetrics,
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Health check
app.get('/health', (req, res) => {
  return res.json({ 
    status: 'ok',
    x402Enabled: true,
    timestamp: new Date().toISOString()
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Token Safety Checker with x402 payments running on port ${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}/api/v1/check-token`);
  console.log(`💳 Payment: ${process.env.WALLET_ADDRESS}`);
  console.log(`🔗 Chain: Base`);
});

module.exports = app;