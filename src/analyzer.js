const axios = require('axios');

class TokenAnalyzer {
  constructor(etherscanApiKey) {
    this.etherscanApiKey = etherscanApiKey;
    this.ETHERSCAN_URL = 'https://api.etherscan.io/api';
  }

  async analyzeToken(contractAddress) {
    try {
      const contractData = await this.getContractCode(contractAddress);
      
      if (!contractData) {
        return this.createResponse(contractAddress, 100, 'DANGER', [
          'Contract not found or invalid address'
        ]);
      }

      let riskScore = 0;
      const redFlags = [];

      if (!contractData.SourceCode || contractData.SourceCode === '') {
        redFlags.push('❌ Unverified contract code');
        riskScore += 35;
      }

      if (contractData.SourceCode && contractData.SourceCode.includes('Proxy')) {
        redFlags.push('⚠️ Uses proxy pattern');
        riskScore += 15;
      }

      const dangerousFunctions = [
        'function pause()',
        'function pauseTransfers',
        'function emergencyWithdraw',
        'selfdestruct',
        'delegatecall'
      ];

      for (const func of dangerousFunctions) {
        if (contractData.SourceCode && contractData.SourceCode.includes(func)) {
          redFlags.push(`❌ Found dangerous function: ${func}`);
          riskScore += 20;
        }
      }

      return this.createResponse(
        contractAddress,
        Math.min(100, riskScore),
        this.getRiskLevel(riskScore),
        redFlags
      );

    } catch (error) {
      return {
        success: false,
        error: error.message,
        address: contractAddress
      };
    }
  }

  async getContractCode(address) {
    try {
      const response = await axios.get(this.ETHERSCAN_URL, {
        params: {
          module: 'contract',
          action: 'getsourcecode',
          address: address,
          apikey: this.etherscanApiKey
        }
      });

      if (response.data.result && response.data.result[0]) {
        return response.data.result[0];
      }
      return null;
    } catch (error) {
      console.error('Etherscan API error:', error.message);
      return null;
    }
  }

  getRiskLevel(score) {
    if (score < 30) return 'SAFE';
    if (score < 70) return 'RISKY';
    return 'DANGER';
  }

  createResponse(address, score, level, flags) {
    return {
      success: true,
      address: address,
      safetyScore: score,
      riskLevel: level,
      redFlags: flags,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = TokenAnalyzer;