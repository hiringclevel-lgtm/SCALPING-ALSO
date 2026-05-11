import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, Clock, Target, ShieldAlert, Zap, CheckCircle, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../AuthContext';

export interface Signal {
  id: string;
  symbol: string;
  signal: 'BUY' | 'SELL' | 'HOLD' | 'STRONG BUY' | 'STRONG SELL' | 'BUY (A)' | 'BUY (B)' | 'SELL (A)' | 'SELL (B)' | 'EXIT BUY' | 'EXIT SELL';
  entry: number;
  sl: number;
  target: number;
  confidence: number;
  timestamp: string;
  strategy: string;
}

const SignalCard: React.FC<{ signal: Signal; index: number; brokerConnected?: boolean }> = ({ signal, index, brokerConnected }) => {
  const isBuy = signal.signal.includes('BUY') && !signal.signal.includes('EXIT');
  const isSell = signal.signal.includes('SELL') && !signal.signal.includes('EXIT');
  const isStrongBuy = signal.signal === 'STRONG BUY';
  const isStrongSell = signal.signal === 'STRONG SELL';
  const isExit = signal.signal.includes('EXIT');
  
  const { user } = useAuth();
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionStatus, setExecutionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [executionMessage, setExecutionMessage] = useState('');

  const handleExecute = async () => {
    if (!user) return;
    setIsExecuting(true);
    setExecutionStatus('idle');
    
    try {
      const token = await user.getIdToken();
      const response = await fetch('/api/execute-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ signal })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || data.details || 'Execution failed');
      }
      
      setExecutionStatus('success');
      setExecutionMessage('Order placed on Dhan successfully!');
    } catch (err: any) {
      setExecutionStatus('error');
      setExecutionMessage(err.message || 'Failed to execute order');
    } finally {
      setIsExecuting(false);
    }
  };

  const getBadgeStyle = () => {
    if (isStrongBuy) return "bg-[#00d4a1] text-black border border-[#00d4a1]";
    if (isStrongSell) return "bg-[#ff4d6d] text-white border border-[#ff4d6d]";
    if (isBuy) return "bg-[#003d2b] text-[#00d4a1] border border-[#004d3a]";
    if (isSell) return "bg-[#4d0016] text-[#ff4d6d] border border-[#6d0020]";
    if (isExit) return "bg-gray-500/10 text-gray-400 border border-gray-500/20";
    return "bg-gray-500/10 text-gray-400 border border-gray-500/20";
  };
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className={cn(
        "bg-gray-900 border rounded-2xl p-5 transition-colors",
        isStrongBuy ? "border-[#00d4a1]/50 shadow-[0_0_15px_rgba(0,212,161,0.1)]" : 
        isStrongSell ? "border-[#ff4d6d]/50 shadow-[0_0_15px_rgba(255,77,109,0.1)]" : 
        "border-gray-800 hover:border-gray-700"
      )}
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-xl font-bold text-white">{signal.symbol}</h3>
          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(signal.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className={cn(
          "px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1",
          getBadgeStyle()
        )}>
          {isBuy && <TrendingUp className="h-3 w-3" />}
          {isSell && <TrendingDown className="h-3 w-3" />}
          {!isBuy && !isSell && <Minus className="h-3 w-3" />}
          {signal.signal}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-5">
        <div className="bg-gray-950 rounded-xl p-3 border border-gray-800/50">
          <p className="text-xs text-gray-500 mb-1">Entry</p>
          <p className="font-mono font-medium text-white">₹{signal.entry?.toFixed(2) || '0.00'}</p>
        </div>
        <div className="bg-gray-950 rounded-xl p-3 border border-gray-800/50">
          <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            <Target className="h-3 w-3 text-blue-400" /> Target
          </p>
          <p className="font-mono font-medium text-blue-400">{signal.target ? `₹${signal.target.toFixed(2)}` : '-'}</p>
        </div>
        <div className="bg-gray-950 rounded-xl p-3 border border-gray-800/50">
          <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
            <ShieldAlert className="h-3 w-3 text-red-400" /> Stop Loss
          </p>
          <p className="font-mono font-medium text-red-400">{signal.sl ? `₹${signal.sl.toFixed(2)}` : '-'}</p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-gray-800">
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full",
                signal.confidence > 85 ? "bg-green-500" : signal.confidence > 70 ? "bg-yellow-500" : "bg-red-500"
              )}
              style={{ width: `${signal.confidence}%` }}
            />
          </div>
          <span className="text-xs text-gray-400">{signal.confidence}% Confidence</span>
        </div>
        <span className="text-xs font-medium text-gray-500 bg-gray-800/50 px-2 py-1 rounded-md">
          {signal.strategy}
        </span>
      </div>

      {brokerConnected && (isBuy || isSell) && (
        <div className="mt-4 pt-4 border-t border-gray-800">
          {executionStatus === 'idle' ? (
            <button
              onClick={handleExecute}
              disabled={isExecuting}
              className="w-full flex items-center justify-center gap-2 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors"
            >
              {isExecuting ? (
                <span className="animate-pulse">Executing on Dhan...</span>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  1-Click Execute
                </>
              )}
            </button>
          ) : executionStatus === 'success' ? (
            <div className="flex items-center gap-2 text-green-400 text-sm bg-green-500/10 p-2 rounded-lg border border-green-500/20">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{executionMessage}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-2 text-red-400 text-sm bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="text-xs">{executionMessage}</span>
              </div>
              <button
                onClick={() => setExecutionStatus('idle')}
                className="text-xs text-gray-400 hover:text-white transition-colors"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default SignalCard;
