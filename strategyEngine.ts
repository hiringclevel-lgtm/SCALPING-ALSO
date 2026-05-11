import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import SignalCard, { Signal } from '../components/SignalCard';
import { Upload, AlertCircle, RefreshCw, Link as LinkIcon, CheckCircle, Settings, Activity, Cpu, Play, Square } from 'lucide-react';
import { motion } from 'framer-motion';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const MARKET_SYMBOLS: Record<string, {symbol: string, name: string}[]> = {
  "Indices": [
    { symbol: '^NSEI', name: 'NIFTY 50' },
    { symbol: '^NSEBANK', name: 'NIFTY BANK' },
    { symbol: 'BSE:SENSEX', name: 'SENSEX' },
    { symbol: 'NSE:FINNIFTY', name: 'FINNIFTY' },
    { symbol: 'NSE:INDIAVIX', name: 'INDIA VIX' },
    { symbol: 'CME_MINI:ES1!', name: 'S&P 500 Futures' },
    { symbol: 'CME_MINI:NQ1!', name: 'Nasdaq 100 Futures' }
  ],
  "Crypto": [
    { symbol: 'BINANCE:BTCUSDT.P', name: 'Bitcoin Perpetual (BTCUSDT.P)' },
    { symbol: 'BINANCE:BTCUSDT', name: 'Bitcoin Spot (BTC/USDT)' },
    { symbol: 'BINANCE:ETHUSDT.P', name: 'Ethereum Perpetual' },
    { symbol: 'BINANCE:SOLUSDT.P', name: 'Solana Perpetual' },
    { symbol: 'BINANCE:XRPUSDT.P', name: 'Ripple Perpetual' }
  ],
  "Commodities": [
    { symbol: 'OANDA:XAUUSD', name: 'Gold (XAU/USD)' },
    { symbol: 'OANDA:XAGUSD', name: 'Silver (XAG/USD)' },
    { symbol: 'MCX:GOLD1!', name: 'MCX Gold Futures' },
    { symbol: 'MCX:SILVER1!', name: 'MCX Silver Futures' },
    { symbol: 'NYMEX:CL1!', name: 'Crude Oil Futures' }
  ],
  "Forex": [
    { symbol: 'OANDA:EURUSD', name: 'EUR/USD' },
    { symbol: 'OANDA:GBPUSD', name: 'GBP/USD' },
    { symbol: 'OANDA:USDJPY', name: 'USD/JPY' },
    { symbol: 'OANDA:AUDUSD', name: 'AUD/USD' },
    { symbol: 'FX_IDC:USDINR', name: 'USD/INR' }
  ],
  "Indian Stocks": [
    { symbol: 'RELIANCE.NS', name: 'Reliance Industries' },
    { symbol: 'TCS.NS', name: 'Tata Consultancy Services' },
    { symbol: 'HDFCBANK.NS', name: 'HDFC Bank' },
    { symbol: 'INFY.NS', name: 'Infosys' },
    { symbol: 'ICICIBANK.NS', name: 'ICICI Bank' },
    { symbol: 'SBIN.NS', name: 'State Bank of India' },
    { symbol: 'BHARTIARTL.NS', name: 'Bharti Airtel' },
    { symbol: 'ITC.NS', name: 'ITC' },
    { symbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever' },
    { symbol: 'LT.NS', name: 'Larsen & Toubro' },
    { symbol: 'BAJFINANCE.NS', name: 'Bajaj Finance' },
    { symbol: 'KOTAKBANK.NS', name: 'Kotak Mahindra Bank' },
    { symbol: 'AXISBANK.NS', name: 'Axis Bank' },
    { symbol: 'ASIANPAINT.NS', name: 'Asian Paints' },
    { symbol: 'MARUTI.NS', name: 'Maruti Suzuki' },
    { symbol: 'SUNPHARMA.NS', name: 'Sun Pharma' },
    { symbol: 'TITAN.NS', name: 'Titan Company' },
    { symbol: 'ULTRACEMCO.NS', name: 'UltraTech Cement' },
    { symbol: 'TATASTEEL.NS', name: 'Tata Steel' },
    { symbol: 'WIPRO.NS', name: 'Wipro' },
    { symbol: 'NTPC.NS', name: 'NTPC' },
    { symbol: 'M&M.NS', name: 'Mahindra & Mahindra' },
    { symbol: 'POWERGRID.NS', name: 'Power Grid Corp' },
    { symbol: 'HCLTECH.NS', name: 'HCL Technologies' },
    { symbol: 'TECHM.NS', name: 'Tech Mahindra' },
    { symbol: 'ONGC.NS', name: 'ONGC' },
    { symbol: 'ADANIENT.NS', name: 'Adani Enterprises' },
    { symbol: 'ADANIPORTS.NS', name: 'Adani Ports' },
    { symbol: 'COALINDIA.NS', name: 'Coal India' },
    { symbol: 'HINDALCO.NS', name: 'Hindalco' },
    { symbol: 'TATAMOTORS.NS', name: 'Tata Motors' },
    { symbol: 'JSWSTEEL.NS', name: 'JSW Steel' },
    { symbol: 'GRASIM.NS', name: 'Grasim Industries' },
    { symbol: 'BAJAJFINSV.NS', name: 'Bajaj Finserv' },
    { symbol: 'CIPLA.NS', name: 'Cipla' },
    { symbol: 'DRREDDY.NS', name: 'Dr. Reddy\'s Labs' },
    { symbol: 'EICHERMOT.NS', name: 'Eicher Motors' },
    { symbol: 'DIVISLAB.NS', name: 'Divi\'s Labs' },
    { symbol: 'APOLLOHOSP.NS', name: 'Apollo Hospitals' },
    { symbol: 'BRITANNIA.NS', name: 'Britannia' },
    { symbol: 'HEROMOTOCO.NS', name: 'Hero MotoCorp' },
    { symbol: 'INDUSINDBK.NS', name: 'IndusInd Bank' },
    { symbol: 'NESTLEIND.NS', name: 'Nestle India' },
    { symbol: 'SBILIFE.NS', name: 'SBI Life Insurance' },
    { symbol: 'HDFCLIFE.NS', name: 'HDFC Life' },
    { symbol: 'TATACONSUM.NS', name: 'Tata Consumer' },
    { symbol: 'BAJAJ-AUTO.NS', name: 'Bajaj Auto' },
    { symbol: 'UPL.NS', name: 'UPL' },
    { symbol: 'BPCL.NS', name: 'BPCL' }
  ]
};

const BROKERS = [
  { id: 'zerodha', name: 'Zerodha Kite' },
  { id: 'dhan', name: 'Dhan' },
  { id: 'groww', name: 'Groww' },
  { id: 'upstox', name: 'Upstox' },
  { id: 'angelone', name: 'Angel One' },
  { id: '5paisa', name: '5paisa' },
  { id: 'fyers', name: 'Fyers' },
  { id: 'shoonya', name: 'Shoonya (Finvasia)' },
  { id: 'sahi', name: 'Sahi' }
];

const AVAILABLE_STRATEGIES = [
  { id: 'PROPRIETARY', name: 'Proprietary Signal Analysis System', desc: 'Dual-strategy confluence system combining a momentum oscillator cross engine with a 20-instance adaptive trend ensemble.' },
  { id: 'STEAPR', name: 'STEAPR Strategy', desc: 'Trend following with dynamic SL. (Currently Active)' },
  { id: 'SHEKHAR-2', name: 'SHEKHAR-2', desc: 'Custom Indicator Strategy' },
  { id: 'VWAP', name: 'VWAP Intraday', desc: 'Volume weighted average price. (Ready for upload)' },
  { id: 'MACD_RSI', name: 'MACD + RSI', desc: 'Momentum & Reversal. (Ready for upload)' },
  { id: 'BOLLINGER', name: 'Bollinger Bands', desc: 'Volatility breakout. (Ready for upload)' },
  { id: 'PRICE_ACTION', name: 'Pure Price Action', desc: 'Support/Resistance & Candlesticks. (Ready for upload)' }
];

export default function Dashboard() {
  const { user } = useAuth();
  const [signals, setSignals] = useState<Signal[]>([]);
  const [isUploading, setIsUploading] = useState<string | null>(null);
  const [error, setError] = useState('');
  
  // Broker Connection State
  const [selectedBroker, setSelectedBroker] = useState('dhan');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [brokerConnected, setBrokerConnected] = useState(false);
  const [connectedBrokerName, setConnectedBrokerName] = useState('');

  // Tab State
  const [activeTab, setActiveTab] = useState<'strategies' | 'signals'>('strategies');
  const [activeStrategies, setActiveStrategies] = useState<string[]>(['PROPRIETARY', 'STEAPR', 'SHEKHAR-2']);

  useEffect(() => {
    if (user) {
      checkBrokerStatus();
    }
  }, [user]);

  const checkBrokerStatus = async () => {
    if (!user) return;
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setBrokerConnected(data.brokerConnected || false);
        setConnectedBrokerName(data.brokerName || '');
      }
    } catch (err) {
      console.error("Error fetching user broker status", err);
    }
  };

  const handleConnectBroker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !apiKey || !apiSecret || !selectedBroker) return;
    
    setIsConnecting(true);
    try {
      const brokerObj = BROKERS.find(b => b.id === selectedBroker);
      const brokerName = brokerObj ? brokerObj.name : selectedBroker;
      
      await updateDoc(doc(db, 'users', user.uid), {
        brokerConnected: true,
        brokerName: brokerName,
        brokerClientId: apiKey,
        brokerApiSecret: apiSecret
      });
      setBrokerConnected(true);
      setConnectedBrokerName(brokerName);
      setApiKey('');
      setApiSecret('');
    } catch (err: any) {
      setError(err.message || 'Failed to connect broker');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectBroker = async () => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        brokerConnected: false,
        brokerName: '',
        brokerClientId: '',
        brokerApiSecret: ''
      });
      setBrokerConnected(false);
      setConnectedBrokerName('');
    } catch (err: any) {
      setError(err.message || 'Failed to disconnect broker');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, strategyId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(strategyId);
    setError('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('strategy', strategyId);

    try {
      if (!user) {
        throw new Error("User session not found. Please refresh the page or log in again.");
      }
      
      const token = await user.getIdToken(true); 
      
      const response = await fetch('/api/upload-csv', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        throw new Error(errData?.details || errData?.error || 'Failed to process CSV');
      }

      const data = await response.json();
      setSignals(data.signals);
      setActiveTab('signals');
    } catch (err: any) {
      setError(err.message || 'An error occurred during upload');
    } finally {
      setIsUploading(null);
      e.target.value = '';
    }
  };

  const toggleStrategy = (id: string) => {
    setActiveStrategies(prev => 
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Strategy Studio</h1>
          <p className="text-gray-400 mt-1">Manage your custom algorithms and execute signals.</p>
        </div>
      </header>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3 text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-800 pb-px">
        <button
          onClick={() => setActiveTab('strategies')}
          className={`px-4 py-2 font-medium text-sm rounded-t-lg transition-colors flex items-center gap-2 ${
            activeTab === 'strategies' 
              ? 'bg-gray-900 text-blue-400 border-t border-l border-r border-gray-800' 
              : 'text-gray-400 hover:text-gray-200 hover:bg-gray-900/50'
          }`}
        >
          <Cpu className="w-4 h-4" />
          My Strategies
        </button>
        <button
          onClick={() => setActiveTab('signals')}
          className={`px-4 py-2 font-medium text-sm rounded-t-lg transition-colors flex items-center gap-2 ${
            activeTab === 'signals' 
              ? 'bg-gray-900 text-blue-400 border-t border-l border-r border-gray-800' 
              : 'text-gray-400 hover:text-gray-200 hover:bg-gray-900/50'
          }`}
        >
          <Settings className="w-4 h-4" />
          Broker & Signals
        </button>
      </div>

      {activeTab === 'strategies' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {AVAILABLE_STRATEGIES.map(strategy => {
            const isActive = activeStrategies.includes(strategy.id);
            const isProcessing = isUploading === strategy.id;
            
            return (
              <div 
                key={strategy.id}
                className={`bg-gray-900 border rounded-2xl p-6 flex flex-col transition-all ${
                  isActive ? 'border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.1)]' : 'border-gray-800'
                }`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isActive ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-800 text-gray-400'}`}>
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{strategy.name}</h3>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${isActive ? 'bg-green-500/20 text-green-400' : 'bg-gray-800 text-gray-400'}`}>
                        {isActive ? 'Running' : 'Stopped'}
                      </span>
                    </div>
                  </div>
                  <button 
                    onClick={() => toggleStrategy(strategy.id)}
                    className={`p-2 rounded-lg transition-colors ${isActive ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' : 'bg-green-500/10 text-green-400 hover:bg-green-500/20'}`}
                    title={isActive ? "Stop Strategy" : "Start Strategy"}
                  >
                    {isActive ? <Square className="w-4 h-4" fill="currentColor" /> : <Play className="w-4 h-4" fill="currentColor" />}
                  </button>
                </div>
                
                <p className="text-sm text-gray-400 mb-6 flex-1">
                  {strategy.desc}
                </p>
                
                <div className="pt-4 border-t border-gray-800">
                  <label className={`relative w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium transition-colors ${
                    isActive 
                      ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer' 
                      : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                  }`}>
                    {isProcessing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    {isProcessing ? 'Processing Data...' : 'Upload Market Data (CSV)'}
                    <input 
                      type="file" 
                      accept=".csv" 
                      className="absolute inset-0 w-full h-full opacity-0 disabled:cursor-not-allowed"
                      style={{ cursor: isActive ? 'pointer' : 'not-allowed' }}
                      onChange={(e) => handleFileUpload(e, strategy.id)}
                      disabled={!isActive || isUploading !== null}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Broker Connection Section */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <LinkIcon className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <h2 className="text-lg font-medium text-white">Broker Integration</h2>
                <p className="text-sm text-gray-400">Connect your preferred broker to enable automated signal execution.</p>
              </div>
            </div>

            {brokerConnected ? (
              <div className="flex items-center justify-between p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5" />
                  <div>
                    <p className="font-medium">{connectedBrokerName || 'Broker'} Connected</p>
                    <p className="text-sm opacity-80">Your account is ready to receive and execute signals.</p>
                  </div>
                </div>
                <button 
                  onClick={handleDisconnectBroker}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-colors border border-gray-700"
                >
                  Change Broker
                </button>
              </div>
            ) : (
              <form onSubmit={handleConnectBroker} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">Select Broker</label>
                  <select
                    value={selectedBroker}
                    onChange={(e) => setSelectedBroker(e.target.value)}
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors appearance-none"
                    required
                  >
                    {BROKERS.map(broker => (
                      <option key={broker.id} value={broker.id}>{broker.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">API Key / Client ID</label>
                  <input 
                    type="text" 
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter API Key"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1">API Secret / Token</label>
                  <input 
                    type="password" 
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    placeholder="Enter API Secret"
                    className="w-full bg-gray-950 border border-gray-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isConnecting}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-medium transition-colors disabled:opacity-70 h-[42px]"
                >
                  {isConnecting ? 'Connecting...' : 'Connect'}
                </button>
              </form>
            )}
          </div>

          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">Recent Signals</h2>
            {signals.length > 0 && (
              <button 
                onClick={() => setSignals([])}
                className="text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1.5 rounded-lg transition-colors border border-gray-700 flex items-center gap-2"
              >
                Clear Signals
              </button>
            )}
          </div>

          {signals.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {signals.map((signal, idx) => (
                <SignalCard key={signal.id} signal={signal} index={idx} brokerConnected={brokerConnected} />
              ))}
            </div>
          ) : (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 border border-dashed border-gray-800 rounded-2xl bg-gray-900/30"
            >
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-800 mb-4">
                <Upload className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-white mb-2">No signals yet</h3>
              <p className="text-gray-400 max-w-sm mx-auto">
                Upload a CSV file with OHLC data (Open, High, Low, Close) to generate your first trading signals.
              </p>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
}
