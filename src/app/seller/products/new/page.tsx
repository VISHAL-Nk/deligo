'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Upload, X, Save, ArrowLeft, Bot, Loader2 } from 'lucide-react';
import Link from 'next/link';
import AIImageGenerator from '@/components/seller/AIImageGenerator';
import SellerAssistantModal, { type AutoFillData } from '@/components/seller/SellerAssistantModal';
import { toastSuccess, toastError, toastWarning, toastInfo } from '@/lib/toast';
import { type PriceCheck, SellerAssistantError, checkPrice, formatInr, sendFeedback } from '@/lib/seller-assistant-client';

interface Category {
  _id: string;
  name: string;
}

// interface Variant {
//   name: string;
//   sku: string;
//   price: number;
//   stock: number;
//   attributes: Record<string, string>;
// }

export default function NewProductPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showAssistantModal, setShowAssistantModal] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  // What the seller assistant filled in, so we can tell it what the seller kept after saving.
  const [assistantFill, setAssistantFill] = useState<AutoFillData | null>(null);
  const [priceCheck, setPriceCheck] = useState<PriceCheck | null>(null);
  const [priceCheckLoading, setPriceCheckLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    categoryId: '',
    sku: '',
    price: '',
    discount: '0',
    stock: '',
    lowStockThreshold: '10',
    status: 'active',
    attributes: {},
    seo: {
      metaTitle: '',
      metaDescription: '',
      keywords: [] as string[],
    },
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/category');
      const data = await response.json();
      if (data.success) {
        setCategories(data.categories);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length + imageFiles.length + imagePreviews.length > 5) {
      toastWarning('Maximum 5 images allowed');
      return;
    }

    setImageFiles([...imageFiles, ...files]);

    // Create previews
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    // Check if this index corresponds to an AI-generated image (base64) or a file
    const totalAIImages = imagePreviews.filter(p => p.startsWith('data:')).length;
    if (index < totalAIImages) {
      // Removing an AI-generated image
      setImagePreviews((prev) => prev.filter((_, i) => i !== index));
    } else {
      // Removing a file-based image
      const fileIndex = index - totalAIImages;
      setImageFiles((prev) => prev.filter((_, i) => i !== fileIndex));
      setImagePreviews((prev) => prev.filter((_, i) => i !== index));
    }
  };

  // Handle AI-generated images
  const handleAIGeneratedImages = (images: string[]) => {
    const remainingSlots = 5 - imagePreviews.length;
    const imagesToAdd = images.slice(0, remainingSlots);
    
    if (imagesToAdd.length < images.length) {
      toastInfo(`Only ${remainingSlots} image slot(s) available. Added ${imagesToAdd.length} of ${images.length} selected images.`);
    }
    
    setImagePreviews((prev) => [...prev, ...imagesToAdd]);
  };

  // const addVariant = () => {
  //   setVariants([
  //     ...variants,
  //     { name: '', sku: '', price: 0, stock: 0, attributes: {} },
  //   ]);
  // };

  // const removeVariant = (index: number) => {
  //   setVariants(variants.filter((_, i) => i !== index));
  // };

  // const updateVariant = (index: number, field: keyof Variant, value: string | number | Record<string, string>) => {
  //   const updated = [...variants];
  //   updated[index] = { ...updated[index], [field]: value };
  //   setVariants(updated);
  // };

  const handleCheckPrice = async () => {
    if (!formData.name.trim() || !formData.categoryId || !(Number(formData.price) > 0)) {
      toastInfo('Add a name, a category and a price first.');
      return;
    }
    setPriceCheckLoading(true);
    try {
      setPriceCheck(await checkPrice({
        name: formData.name,
        categoryId: formData.categoryId,
        price: Number(formData.price),
      }));
    } catch (err) {
      toastError(err instanceof SellerAssistantError ? err.message : 'Could not check the price');
    } finally {
      setPriceCheckLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const formDataToSend = new FormData();

      // Append file-based images
      imageFiles.forEach((file) => {
        formDataToSend.append('images', file);
      });

      // Append AI-generated images (base64 strings)
      const aiGeneratedImages = imagePreviews.filter(p => p.startsWith('data:'));
      if (aiGeneratedImages.length > 0) {
        formDataToSend.append('aiGeneratedImages', JSON.stringify(aiGeneratedImages));
      }

      // Append product data
      formDataToSend.append('name', formData.name);
      formDataToSend.append('description', formData.description);
      formDataToSend.append('categoryId', formData.categoryId);
      formDataToSend.append('sku', formData.sku);
      formDataToSend.append('price', formData.price);
      formDataToSend.append('discount', formData.discount);
      formDataToSend.append('stock', formData.stock);
      formDataToSend.append('lowStockThreshold', formData.lowStockThreshold);
      formDataToSend.append('status', formData.status);
      
      // if (variants.length > 0) {
      //   formDataToSend.append('variants', JSON.stringify(variants));
      // }

      formDataToSend.append('seo', JSON.stringify(formData.seo));

      const response = await fetch('/api/seller/products', {
        method: 'POST',
        body: formDataToSend,
      });

      const data = await response.json();

      if (data.success) {
        if (assistantFill) {
          // Best effort: tells the assistant which suggestions were kept, to measure accuracy.
          sendFeedback(assistantFill.suggestionId, {
            finalPrice: Number(formData.price),
            productId: data.data?._id ? String(data.data._id) : null,
            kept: {
              title: formData.name === assistantFill.title,
              description: formData.description === assistantFill.description,
              keywords: JSON.stringify(formData.seo.keywords) === JSON.stringify(assistantFill.keywords),
              category: formData.categoryId === assistantFill.categoryId,
              price: assistantFill.price !== undefined && formData.price === assistantFill.price,
            },
          }).catch(() => undefined);
        }
        toastSuccess('Product created successfully!');
        router.push('/seller/products');
      } else {
        toastError(data.message || 'Failed to create product');
      }
    } catch (error) {
      console.error('Error creating product:', error);
      toastError('Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/seller/products"
            className="inline-flex items-center text-green-600 hover:text-green-700 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Products
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Add New Product</h1>
          <p className="text-gray-600 mt-1">Fill in the details below to create a new product</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Basic Information</h2>
              <button
                type="button"
                onClick={() => setShowAssistantModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg font-medium hover:bg-indigo-100 transition-colors"
              >
                <Bot className="w-4 h-4" />
                Open AI Assistant
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Enter product name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Describe your product"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="">Select a category</option>
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="e.g., PROD-001"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Pricing & Inventory */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Pricing & Inventory</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => {
                    setFormData({ ...formData, price: e.target.value });
                    setPriceCheck(null);
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={handleCheckPrice}
                  disabled={priceCheckLoading}
                  className="mt-1 text-sm text-indigo-700 hover:text-indigo-900 disabled:opacity-50 inline-flex items-center"
                >
                  {priceCheckLoading && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                  Check my price against similar products
                </button>
                {priceCheck && (
                  <div className="mt-2 p-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 space-y-1">
                    {priceCheck.band ? (
                      <p>
                        Similar products sell for {formatInr(priceCheck.band.low)} to {formatInr(priceCheck.band.high)}
                        {' '}(median {formatInr(priceCheck.band.median)}). Your price is{' '}
                        <span className="font-semibold">
                          {priceCheck.position === 'in_band' ? 'within that range' : priceCheck.position === 'below_band' ? 'below that range' : 'above that range'}
                        </span>
                        {priceCheck.percentile !== null && <> and higher than {priceCheck.percentile}% of them</>}.
                      </p>
                    ) : (
                      <p>There aren&apos;t enough similar products on Deligo to compare with yet.</p>
                    )}
                    {priceCheck.warnings.filter((w) => w.code !== 'no_price_data').map((w, i) => (
                      <p key={i} className={w.hard ? 'text-red-700' : 'text-amber-700'}>{w.message}</p>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Discount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.discount}
                  onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stock Quantity *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Low Stock Threshold
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.lowStockThreshold}
                  onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Images */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Product Images</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {imagePreviews.map((preview, index) => (
                  <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-gray-200">
                    <Image src={preview} alt={`Preview ${index + 1}`} fill className="object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    {/* AI Generated Badge */}
                    {preview.startsWith('data:') && (
                      <div className="absolute bottom-1 left-1 px-2 py-0.5 bg-purple-600 text-white text-xs rounded-full">
                        AI
                      </div>
                    )}
                  </div>
                ))}
                
                {imagePreviews.length < 5 && (
                  <label className="aspect-square border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-green-500 hover:bg-green-50 transition-colors">
                    <div className="text-center">
                      <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                      <span className="text-sm text-gray-600">Upload</span>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <p className="text-sm text-gray-500">Upload up to 5 images. First image will be the main image.</p>

              {/* AI Image Generator */}
              <AIImageGenerator
                productName={formData.name}
                productDescription={formData.description}
                onImagesSelected={handleAIGeneratedImages}
                maxImages={5 - imagePreviews.length}
              />
            </div>
          </div>

          {/* SEO */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">SEO (Optional)</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Meta Title
                </label>
                <input
                  type="text"
                  value={formData.seo.metaTitle}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      seo: { ...formData.seo, metaTitle: e.target.value },
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Meta Description
                </label>
                <textarea
                  rows={2}
                  value={formData.seo.metaDescription}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      seo: { ...formData.seo, metaDescription: e.target.value },
                    })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
            >
              <Save className="w-5 h-5 mr-2" />
              {loading ? 'Creating...' : 'Create Product'}
            </button>
            <Link
              href="/seller/products"
              className="px-6 py-3 border border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>

      <SellerAssistantModal
        isOpen={showAssistantModal}
        onClose={() => setShowAssistantModal(false)}
        initialName={formData.name}
        initialCategoryId={formData.categoryId}
        categories={categories}
        onAutoFill={(data) => {
          setAssistantFill(data);
          setPriceCheck(null);
          setFormData(prev => ({
            ...prev,
            name: data.title || prev.name,
            description: data.description || prev.description,
            price: data.price ?? prev.price,
            categoryId: data.categoryId || prev.categoryId,
            seo: {
              ...prev.seo,
              metaTitle: data.title || prev.seo.metaTitle,
              keywords: data.keywords.length ? data.keywords : prev.seo.keywords,
            }
          }));
          toastSuccess(data.price ? 'Listing and price filled in. Review them before saving.' : 'Listing text filled in. Set or check your price before saving.');
        }}
      />
    </div>
  );
}
