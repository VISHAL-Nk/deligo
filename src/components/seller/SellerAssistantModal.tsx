'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  FileText,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { renderChatMarkdown } from '@/components/chat/markdown';
import {
  type ListingDraft,
  SellerAssistantError,
  askAssistant,
  draftListing,
  formatInr,
} from '@/lib/seller-assistant-client';

// The AI behind this modal runs in the seller assistant service (Python, port 8006).
// Prices come from that service's pricing engine, which compares similar Deligo products;
// the AI only writes the text.

type Tool = 'listing' | 'chat';

type CategoryOption = { _id: string; name: string };

export type AutoFillData = {
  suggestionId: string;
  title: string;
  categoryId: string | null;
  description: string;
  keywords: string[];
  price?: string;
};

interface SellerAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName?: string;
  initialCategoryId?: string;
  categories?: CategoryOption[];
  onAutoFill?: (data: AutoFillData) => void;
}

const LEVEL_STYLE: Record<string, string> = {
  high: 'bg-green-100 text-green-800 border-green-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-red-100 text-red-800 border-red-200',
};

export default function SellerAssistantModal({
  isOpen,
  onClose,
  initialName = '',
  initialCategoryId = '',
  categories = [],
  onAutoFill,
}: SellerAssistantModalProps) {
  const [activeTool, setActiveTool] = useState<Tool>('listing');

  // Listing generator
  const [listingName, setListingName] = useState('');
  const [listingCategoryId, setListingCategoryId] = useState('');
  const [listingFeatures, setListingFeatures] = useState('');
  const [listingCostPrice, setListingCostPrice] = useState('');
  const [listingResult, setListingResult] = useState<ListingDraft | null>(null);
  const [listingError, setListingError] = useState<string | null>(null);
  const [listingLoading, setListingLoading] = useState(false);
  const [copiedTitle, setCopiedTitle] = useState(false);
  const [copiedDesc, setCopiedDesc] = useState(false);

  // Questions
  const [chatQuery, setChatQuery] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setListingName(initialName);
      setListingCategoryId(initialCategoryId);
    }
  }, [isOpen, initialName, initialCategoryId]);

  if (!isOpen) return null;

  const handleGenerateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingName.trim()) return;

    setListingLoading(true);
    setListingResult(null);
    setListingError(null);
    try {
      const data = await draftListing({
        name: listingName,
        categoryId: listingCategoryId || null,
        features: listingFeatures || null,
        costPrice: listingCostPrice ? Number(listingCostPrice) : null,
      });
      setListingResult(data);
    } catch (err) {
      console.error(err);
      setListingError(err instanceof SellerAssistantError ? err.message : 'An error occurred');
    } finally {
      setListingLoading(false);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuery.trim()) return;

    const userMessage = chatQuery;
    setChatHistory((prev) => [...prev, { role: 'user', text: userMessage }]);
    setChatQuery('');
    setChatLoading(true);

    try {
      const data = await askAssistant(userMessage);
      setChatHistory((prev) => [...prev, { role: 'assistant', text: data.answer }]);
    } catch (err) {
      console.error(err);
      const msg = err instanceof SellerAssistantError ? err.message : 'Connection failed.';
      setChatHistory((prev) => [...prev, { role: 'assistant', text: 'Error: ' + msg }]);
    } finally {
      setChatLoading(false);
    }
  };

  const copyToClipboard = (text: string, type: 'title' | 'desc') => {
    navigator.clipboard.writeText(text);
    if (type === 'title') {
      setCopiedTitle(true);
      setTimeout(() => setCopiedTitle(false), 2000);
    } else {
      setCopiedDesc(true);
      setTimeout(() => setCopiedDesc(false), 2000);
    }
  };

  const handleAutoFill = (withPrice: boolean) => {
    if (!onAutoFill || !listingResult) return;
    const { listing, price } = listingResult;
    onAutoFill({
      suggestionId: listingResult.suggestionId,
      title: listing.title,
      categoryId: listing.categoryId,
      description: listing.description,
      keywords: listing.keywords,
      price: withPrice && price.recommended ? String(price.recommended) : undefined,
    });
    onClose();
  };

  const result = listingResult;
  const hardWarnings = result?.warnings.filter((w) => w.hard) ?? [];
  const softWarnings = result?.warnings.filter((w) => !w.hard) ?? [];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-indigo-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg text-white">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 leading-tight">AI Seller Assistant</h2>
              <p className="text-xs text-indigo-600 font-medium">Prices checked against similar products on Deligo</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-500 hover:bg-indigo-100 rounded-lg transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
          {/* Sidebar Tools */}
          <div className="md:w-64 border-b md:border-b-0 md:border-r border-gray-200 bg-gray-50 p-4 space-y-2 flex-shrink-0">
            <button
              onClick={() => setActiveTool('listing')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors font-medium ${
                activeTool === 'listing' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-gray-700 hover:bg-indigo-100 border border-gray-200'
              }`}
            >
              <FileText className="w-5 h-5" />
              Listing Generator
            </button>

            <button
              onClick={() => setActiveTool('chat')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors font-medium ${
                activeTool === 'chat' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white text-gray-700 hover:bg-indigo-100 border border-gray-200'
              }`}
            >
              <MessageSquare className="w-5 h-5" />
              Ask Assistant
            </button>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 flex overflow-hidden bg-white">
            {activeTool === 'listing' && (
              <div className="flex flex-col md:flex-row w-full h-full">
                <div className="p-6 border-b md:border-b-0 md:border-r border-gray-200 md:w-5/12 overflow-y-auto">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800">Generate Listing</h3>
                  <form onSubmit={handleGenerateListing} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Product Name / Idea *</label>
                      <input required minLength={2} maxLength={200} type="text" value={listingName} onChange={(e) => setListingName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500" placeholder="e.g. Ceramic coffee mug set" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                      <select value={listingCategoryId} onChange={(e) => setListingCategoryId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500">
                        <option value="">Let the assistant suggest one</option>
                        {categories.map((cat) => (
                          <option key={cat._id} value={cat._id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price (₹)</label>
                      <input type="number" min="0" step="0.01" value={listingCostPrice} onChange={(e) => setListingCostPrice(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500" placeholder="e.g. 200" />
                      <p className="text-xs text-gray-500 mt-1">Used to make sure the suggested price covers your cost and a minimum margin.</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Key Features</label>
                      <textarea value={listingFeatures} maxLength={3000} onChange={(e) => setListingFeatures(e.target.value)} rows={4} className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500" placeholder="e.g. Set of 4, 350 ml each, microwave safe" />
                      <p className="text-xs text-gray-500 mt-1">The text only uses facts you give here.</p>
                    </div>
                    <button disabled={listingLoading} type="submit" className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                      {listingLoading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Bot className="w-5 h-5 mr-2" />}
                      {listingLoading ? 'Generating...' : 'Generate with AI'}
                    </button>
                  </form>
                </div>

                <div className="p-6 md:w-7/12 bg-gray-50 overflow-y-auto">
                  {listingLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-gray-500">
                      <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mb-4" />
                      <p>Writing the listing and checking prices of similar products...</p>
                    </div>
                  )}
                  {!listingLoading && listingError && (
                    <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-800 text-sm">{listingError}</div>
                  )}
                  {!listingLoading && !result && !listingError && (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 text-center">
                      <FileText className="w-12 h-12 mb-3 opacity-50" />
                      <p>Your AI-generated listing will appear here.</p>
                    </div>
                  )}
                  {result && (
                    <div className="space-y-5">
                      {result.status === 'needs_review' && (
                        <div className="p-4 rounded-lg border border-amber-200 bg-amber-50">
                          <p className="font-semibold text-amber-900 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" /> Please review before using this listing
                          </p>
                          {hardWarnings.length > 0 && (
                            <ul className="mt-2 text-sm text-amber-900 list-disc pl-5 space-y-1">
                              {hardWarnings.map((w, i) => <li key={i}>{w.message}</li>)}
                            </ul>
                          )}
                        </div>
                      )}

                      {onAutoFill && (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button onClick={() => handleAutoFill(result.autofillPrice)} className="flex-1 flex justify-center items-center py-3 px-4 rounded-lg shadow-sm font-bold text-white bg-green-600 hover:bg-green-700 transition-colors">
                            <Check className="w-5 h-5 mr-2" />
                            {result.autofillPrice ? 'Use this listing and price' : 'Use this listing text'}
                          </button>
                          {!result.autofillPrice && result.price.recommended !== null && (
                            <button onClick={() => handleAutoFill(true)} className="flex-1 py-3 px-4 rounded-lg font-semibold border border-green-600 text-green-700 hover:bg-green-50 transition-colors">
                              I checked it: also use {formatInr(result.price.recommended)}
                            </button>
                          )}
                        </div>
                      )}

                      {/* Price */}
                      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center"><Tag className="w-3 h-3 mr-1" /> Suggested Price</h3>
                            <p className="font-bold text-indigo-700 text-2xl">
                              {result.price.recommended !== null ? formatInr(result.price.recommended) : 'Set your own price'}
                            </p>
                          </div>
                          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${LEVEL_STYLE[result.confidence.level]}`}>
                            <ShieldCheck className="w-3 h-3 inline mr-1" />
                            {result.confidence.level} confidence · {result.confidence.score}/100
                          </span>
                        </div>
                        {result.price.band && (
                          <p className="text-sm text-gray-700 mt-2">
                            Similar products sell for {formatInr(result.price.band.low)} to {formatInr(result.price.band.high)} (median {formatInr(result.price.band.median)}).
                          </p>
                        )}
                        <p className="text-sm text-gray-600 mt-1">{result.price.explanation}</p>
                        {result.price.positioning && result.price.reason && (
                          <p className="text-sm text-gray-600 mt-1"><span className="font-medium capitalize">{result.price.positioning}:</span> {result.price.reason}</p>
                        )}
                        {result.price.costFloor !== null && (
                          <p className="text-xs text-gray-500 mt-1">Lowest price that covers your cost and minimum margin: {formatInr(result.price.costFloor)}</p>
                        )}
                        <ul className="mt-3 text-xs text-gray-600 list-disc pl-5 space-y-0.5">
                          {result.confidence.reasons.map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                        {result.price.comparables.length > 0 && (
                          <details className="mt-3">
                            <summary className="text-sm text-indigo-700 cursor-pointer">Compared with {result.price.comparableCount} products</summary>
                            <table className="w-full mt-2 text-sm">
                              <tbody>
                                {result.price.comparables.slice(0, 6).map((c) => (
                                  <tr key={c.productId} className="border-t border-gray-100">
                                    <td className="py-1 pr-2">
                                      <Link href={`/products/${c.productId}`} target="_blank" className="text-gray-800 hover:text-indigo-700">{c.name}</Link>
                                    </td>
                                    <td className="py-1 text-right font-medium text-gray-900">{formatInr(c.effectivePrice)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </details>
                        )}
                      </div>

                      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Category</h3>
                        <p className="font-semibold text-gray-900">{result.listing.categoryName || 'Not chosen'}</p>
                        {result.listing.categorySource === 'model' && (
                          <p className="text-xs text-gray-500 mt-1">Suggested by the assistant. Check it fits.</p>
                        )}
                      </div>

                      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Optimized Title</h3>
                          <button onClick={() => copyToClipboard(result.listing.title, 'title')} className="text-indigo-600 hover:text-indigo-800 bg-indigo-50 p-1.5 rounded-md">
                            {copiedTitle ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        <p className="font-semibold text-gray-900">{result.listing.title}</p>
                      </div>

                      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Description</h3>
                          <button onClick={() => copyToClipboard(result.listing.description, 'desc')} className="text-indigo-600 hover:text-indigo-800 bg-indigo-50 p-1.5 rounded-md">
                            {copiedDesc ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        {/* Sanitized by the service to p, ul, ol, li, strong, em and br only. */}
                        <div className="prose prose-sm prose-indigo" dangerouslySetInnerHTML={{ __html: result.listing.description }}></div>
                      </div>

                      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">SEO Keywords</h3>
                        <div className="flex flex-wrap gap-2">
                          {result.listing.keywords.map((kw, i) => (
                            <span key={i} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-medium border border-indigo-100">
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>

                      {(softWarnings.length > 0 || result.fixes.length > 0) && (
                        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Checks applied</h3>
                          <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                            {softWarnings.map((w, i) => <li key={`w${i}`}>{w.message}</li>)}
                            {result.fixes.map((f, i) => <li key={`f${i}`}>{f}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Questions */}
            {activeTool === 'chat' && (
              <div className="flex flex-col w-full h-full bg-gray-50">
                <div className="p-4 border-b border-gray-200 bg-white flex items-center shadow-sm z-10">
                  <h3 className="text-lg font-semibold text-gray-800">Ask Assistant</h3>
                  <p className="text-xs text-gray-500 ml-3 hidden sm:block">Ask about sales strategies or selling on Deligo.</p>
                </div>

                <div className="flex-1 p-6 overflow-y-auto flex flex-col space-y-4">
                  {chatHistory.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                      <MessageSquare className="w-12 h-12 mb-3 opacity-50" />
                      <p>How can I help you grow your store today?</p>
                      <div className="flex gap-2 mt-4 flex-wrap justify-center max-w-md">
                        <span className="px-3 py-1.5 bg-white border border-gray-200 shadow-sm rounded-full text-xs cursor-pointer hover:bg-gray-50 text-gray-700 font-medium" onClick={() => setChatQuery('How can I increase conversion rate?')}>How can I increase conversion rate?</span>
                        <span className="px-3 py-1.5 bg-white border border-gray-200 shadow-sm rounded-full text-xs cursor-pointer hover:bg-gray-50 text-gray-700 font-medium" onClick={() => setChatQuery('Best practices for product photos?')}>Best practices for product photos?</span>
                      </div>
                    </div>
                  )}

                  {chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-5 py-3.5 shadow-sm text-sm ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white rounded-tr-sm whitespace-pre-wrap'
                          : 'bg-white text-gray-800 rounded-tl-sm border border-gray-100'
                      }`}>
                        {msg.role === 'user' ? msg.text : renderChatMarkdown(msg.text)}
                      </div>
                    </div>
                  ))}

                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-white rounded-2xl px-5 py-3.5 rounded-tl-sm border border-gray-100 shadow-sm flex items-center gap-2">
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 border-t border-gray-200 bg-white">
                  <form onSubmit={handleChat} className="flex gap-2 max-w-4xl mx-auto">
                    <input
                      type="text"
                      value={chatQuery}
                      maxLength={3000}
                      onChange={(e) => setChatQuery(e.target.value)}
                      placeholder="Type your question..."
                      className="flex-1 px-4 py-3 border-gray-300 rounded-xl shadow-sm focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50"
                    />
                    <button
                      type="submit"
                      disabled={chatLoading || !chatQuery.trim()}
                      className="px-6 py-3 bg-indigo-600 text-white rounded-xl shadow-sm hover:bg-indigo-700 disabled:opacity-50 font-medium transition-colors"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
