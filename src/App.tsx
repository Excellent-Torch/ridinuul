import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ShoppingCart, Search, Plus, Minus, Trash2, Loader2, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { getProducts, getProductsByCategory, searchProducts } from './lib/sanity';
import { initiatePayment, getPolicyLinks } from './lib/payhere';
import { Label } from './components/ui/label';
import { recolorClothing, type LoadingStatus } from './lib/clothing-recolor';
import type { Product, CartItem } from './types';
import { Button } from '@/components/ui/button';
import ThemeToggle from '@/components/ui/theme-toggle';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MagicCard } from "@/components/ui/magic-card";
import { Marquee } from "@/components/ui/marquee";

import { AnimatePresence, motion, useScroll, useTransform, useInView } from 'framer-motion';
import { categorizeProducts, calculateShippingTotal, getDiscountedPrice, getShippingLabel, hasAnyShippingFee, isPriceCutDiscount } from './lib/utils';
import TextAnimation from '@/components/ui/scroll-text';
import RotatingText from '@/components/RotatingText';
import WhatsAppChat from './components/ui/WhatsAppChat';
import MobileBottomNav from './components/layout/MobileBottomNav';
import NewYearCelebration, { NewYearHeroBadge } from './components/NewYearCelebration';


const CATEGORIES = ['All', 'Dresses', 'Tops', 'Skirts'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = [
  { name: 'Black', value: '#000000' },
  { name: 'White', value: '#FFFFFF' },
  { name: 'Red', value: '#DC2626' },
  { name: 'Blue', value: '#2563EB' },
  { name: 'Green', value: '#16A34A' },
  { name: 'Pink', value: '#EC4899' },
  { name: 'Beige', value: '#D4A574' },
];

const REVIEWS = [
  { name: 'Ayesha M.', review: 'Absolutely love my new dress! The craftsmanship is exceptional and it fits perfectly.', rating: 5 },
  { name: 'Priya S.', review: 'Beautiful handmade tops. You can really feel the quality and attention to detail.', rating: 5 },
  { name: 'Nimali K.', review: 'Fast delivery and the skirt exceeded my expectations. Will definitely order again!', rating: 5 },
  { name: 'Dilini R.', review: 'The colors are vibrant and true to the photos. Amazing quality for the price.', rating: 4 },
  { name: 'Sachini W.', review: 'I get so many compliments when I wear my dress from here. Highly Recommended!!', rating: 5 },
  { name: 'Rashmi P.', review: 'Traditional designs with a Modern Twist. Perfect for any occasion!', rating: 5 },
  { name: 'Tharushi L.', review: 'The fabric quality is outstanding. Very comfortable to wear all day :)', rating: 4 },
  { name: 'Kavindi J.', review: 'Love supporting local artisans. These pieces are truly unique and Beautiful!', rating: 5 },
];

const formatPrice = (price: number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', minimumFractionDigits: 0 }).format(price);

const getEffectiveUnitPrice = (product: Pick<Product, 'price' | 'discountType' | 'discountValue'>) =>
  getDiscountedPrice(product.price, product.discountType, product.discountValue);

const hasPriceCut = (product: Pick<Product, 'discountType' | 'discountValue'>) =>
  isPriceCutDiscount(product.discountType, product.discountValue);

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cartAnimation, setCartAnimation] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [recoloredImages, setRecoloredImages] = useState<Record<number, string>>({});
  const [recolorStatus, setRecolorStatus] = useState<LoadingStatus>('idle');
  const [sizeError, setSizeError] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [categorizeMethod, setCategorizeMethod] = useState<'none' | 'price' | 'availability' | 'category'>('none');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  
  // Checkout form state
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    notes: '',
  });

  // Scroll animation setup
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start start', 'end end'] });

  // Products section ref to detect when it's in view (for background blur)
  const productsRef = useRef<HTMLElement | null>(null);
  // use a lower threshold so small mobile viewports trigger reliably
  const isProductsInView = useInView(productsRef, { amount: 0.05 });

  // Section transforms
  const heroScale = useTransform(scrollYProgress, [0, 0.15], [1, 0.97]);
  const heroRotate = useTransform(scrollYProgress, [0, 0.15], [0, -1.5]);
  const productsScale = useTransform(scrollYProgress, [0.05, 0.15], [0.97, 1]);
  const productsRotate = useTransform(scrollYProgress, [0.05, 0.10], [0.2, 0]);
  const footerScale = useTransform(scrollYProgress, [0.85, 1], [0.97, 1]);
  const footerRotate = useTransform(scrollYProgress, [0.85, 1], [1.5, 0]);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = selectedCategory === 'all' ? await getProducts() : await getProductsByCategory(selectedCategory);
      setProducts(data);
    } catch {
      setError('Failed to load products. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedCategory]);

  const runSearch = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      await fetchProducts();
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      setProducts(await searchProducts(trimmed));
    } catch {
      setError('Search failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [fetchProducts]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    // Set isMobile on mount and on resize
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchQuery);
  };

  const addToCart = (product: Product, qty: number = 1, size?: string, color?: string) => {
    const cartId = `${product._id}-${size || 'default'}-${color || 'default'}`;
    setCart(prev => {
      const existing = prev.find(item => item._id === cartId);
      return existing
        ? prev.map(item => item._id === cartId ? { ...item, quantity: item.quantity + qty } : item)
        : [...prev, { ...product, _id: cartId, quantity: qty, size, color }];
    });
    setCartAnimation(true);
    setTimeout(() => setCartAnimation(false), 600);
    setTimeout(() => setIsCartOpen(true), 100);
  };

  const openProductModal = (product: Product) => {
    setSelectedProduct(product);
    setSelectedSize('');
    setSelectedColor('');
    setQuantity(1);
    setRecoloredImages({});
    setRecolorStatus('idle');
    setCurrentImageIndex(0);
    setSizeError(false);
  };

  const closeProductModal = () => {
    setSelectedProduct(null);
    setSelectedSize('');
    setSelectedColor('');
    setQuantity(1);
    setRecoloredImages({});
    setRecolorStatus('idle');
    setCurrentImageIndex(0);
    setSizeError(false);
  };

  // Compute all product images for color selection
  const allProductImages = useMemo(() => {
    if (!selectedProduct) return [];
    const images = [selectedProduct.imageUrl];
    if (selectedProduct.images && selectedProduct.images.length > 0) {
      images.push(...selectedProduct.images);
    }
    return images.filter(Boolean) as string[];
  }, [selectedProduct]);

  const handleColorSelect = useCallback(async (colorName: string, colorValue: string) => {
    setSelectedColor(colorName);
    const currentImageUrl = allProductImages[currentImageIndex];
    if (!currentImageUrl) return;
    
    try {
      const recolored = await recolorClothing(
        currentImageUrl,
        colorValue,
        setRecolorStatus
      );
      setRecoloredImages(prev => ({ ...prev, [currentImageIndex]: recolored }));
    } catch {
      setRecoloredImages(prev => {
        const next = { ...prev };
        delete next[currentImageIndex];
        return next;
      });
    }
  }, [allProductImages, currentImageIndex]);

  const clearCurrentRecolor = useCallback(() => {
    setRecoloredImages(prev => {
      const next = { ...prev };
      delete next[currentImageIndex];
      return next;
    });
    setSelectedColor('');
  }, [currentImageIndex]);

  const handleAddFromModal = () => {
    if (!selectedProduct) return;
    if (SIZES.length > 0 && !selectedSize) {
      setSizeError(true);
      return;
    }
    addToCart(selectedProduct, quantity, selectedSize, selectedColor);
    closeProductModal();
  };

  const updateQuantity = (id: string, delta: number) =>
    setCart(prev => prev.map(item => item._id === id ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item).filter(item => item.quantity > 0));

  // Cart calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + getEffectiveUnitPrice(item) * item.quantity, 0);
  const shippingTotal = useMemo(() => calculateShippingTotal(cart), [cart]);
  const cartTotal = cartSubtotal + shippingTotal;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const hasFreeShipping = !hasAnyShippingFee(cart);

  const grouped = useMemo(() => {
    return categorizeMethod === 'none' ? null : categorizeProducts(products, categorizeMethod as any);
  }, [products, categorizeMethod]);

  const displayGroups = useMemo(() => {
    if (!grouped) return null;
    // Only apply numeric sorting for price grouping
    if (categorizeMethod === 'price') {
      return Object.fromEntries(Object.entries(grouped).map(([label, items]) => [label, [...items].sort((a: any, b: any) => {
        const aPrice = getDiscountedPrice(a.price ?? 0, a.discountType, a.discountValue);
        const bPrice = getDiscountedPrice(b.price ?? 0, b.discountType, b.discountValue);
        return sortOrder === 'asc' ? aPrice - bPrice : bPrice - aPrice;
      })]));
    }
    return grouped;
  }, [grouped, sortOrder, categorizeMethod]);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    setIsCheckoutOpen(true);
  };

  const handleWhatsAppOrder = (cartItems: CartItem[], total: number, shipping: number) => {
    if (cartItems.length === 0) return;
    
    const WHATSAPP_NUMBER = '94712376114';
    
    // Build the order message
    const lines: string[] = [
      '🛒 *New Order from Website*',
      '',
      '*Order Items:*',
    ];
    
    cartItems.forEach((item, index) => {
      const itemUnitPrice = getEffectiveUnitPrice(item);
      let itemLine = `${index + 1}. ${item.name} × ${item.quantity}`;
      if (item.size) itemLine += ` (Size: ${item.size})`;
      if (item.color) itemLine += ` (Color: ${item.color})`;
      itemLine += ` - ${formatPrice(itemUnitPrice * item.quantity)}`;
      lines.push(itemLine);
    });
    
    lines.push('');
    lines.push(`*Subtotal:* ${formatPrice(total - shipping)}`);
    lines.push(`*Shipping:* ${shipping === 0 ? 'Free' : formatPrice(shipping)}`);
    lines.push(`*Total:* ${formatPrice(total)}`);
    lines.push('');
    lines.push('_Please confirm my order and share payment details._');
    
    const message = encodeURIComponent(lines.join('\n'));
    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;
    
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setIsProcessingPayment(true);
    setIsCheckoutOpen(false); // Close form before opening PayHere
    try {
      await initiatePayment(cart, cartTotal, () => {
        setCart([]);
        setCheckoutForm({
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          address: '',
          city: '',
          notes: '',
        });
      }, checkoutForm);
    } catch (error) {
      console.error('Payment failed:', error);
      alert('Payment failed. Please try again.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const updateCheckoutForm = (field: string, value: string) => {
    setCheckoutForm(prev => ({ ...prev, [field]: value }));
  };

  const scrollToProducts = useCallback(() => {
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const selectCategory = (cat: string) => {
    setSelectedCategory(cat);
    // Smooth-scroll to products section after category change
    window.setTimeout(scrollToProducts, 120);
  };

  const handleMobileSearch = (query: string) => {
    setSearchQuery(query);
    void runSearch(query);
    window.setTimeout(scrollToProducts, 120);
  };

  return (
    <div ref={containerRef} className="min-h-screen bg-background dark:text-white">
      {/* Block interactions while external payment gateway is open */}
      {isProcessingPayment && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
          <div className="bg-card px-6 py-4 rounded-md flex items-center gap-3 shadow-lg dark:shadow-[0_10px_20px_rgba(255,255,255,0.06)]">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-medium">Opening payment gateway…</span>
          </div>
        </div>
      )}
      {/* Blur overlay applied when products section is in view. Hidden on mobile to avoid heavy GPU compositing while scrolling. */}
      <div
        aria-hidden
        className={`hidden md:block fixed inset-0 pointer-events-none z-[15] transition duration-300 ${isProductsInView ? 'bg-black/10 backdrop-blur-md' : 'bg-transparent backdrop-blur-0'}`}
        style={{
          WebkitBackdropFilter: isProductsInView ? 'blur(6px)' : 'none',
          backdropFilter: isProductsInView ? 'blur(6px)' : 'none',
        }}
      />
      {/* Header */}
      <header className="bg-card shadow-sm dark:shadow-[0_1px_2px_rgba(255,255,255,0.04)] sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between h-14 sm:h-16">
          <a
            href="/"
            className="relative flex items-center gap-2 p-1 sm:p-2 rounded-lg overflow-hidden"
          >
              <img src="/logo-256.png" alt="Handmade Threads Logo" fetchPriority="high" className="relative z-10 h-11 w-11 sm:h-12 sm:w-12 drop-shadow-[0_4px_32px_rgba(212,165,116,0.45)] dark:drop-shadow-[0_4px_32px_rgba(255,255,255,0.08)]" />
              <span className="sr-only">Handmade Threads</span>
            </a>
          <nav className="hidden md:flex gap-2">
            {CATEGORIES.map(cat => (
              <Button key={cat} variant={selectedCategory === cat.toLowerCase() ? 'default' : 'ghost'} onClick={() => selectCategory(cat.toLowerCase())}>
                {cat}
              </Button>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <form onSubmit={handleSearch} className="hidden md:block">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground dark:text-white" />
                <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search..." className="pl-10 w-48 lg:w-64" />
              </div>
            </form>
            <Button
              variant="ghost"
              size="icon"
              className={`relative hidden md:inline-flex ${cartAnimation ? 'animate-bounce' : ''}`}
              onClick={() => setIsCartOpen(open => !open)}
              aria-label="Open cart"
              aria-expanded={isCartOpen}
            >
              <AnimatePresence>
                {cartAnimation && (
                  <motion.div
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 1.3, opacity: 1 }}
                    exit={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0 z-10"
                  >
                    <ShoppingCart className="h-5 w-5 text-primary" />
                  </motion.div>
                )}
              </AnimatePresence>
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && <Badge className="absolute -top-0.5 -right-0.5 h-5 min-w-5 px-1 p-0 flex items-center justify-center text-[10px]">{cartCount}</Badge>}
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <MobileBottomNav
        categories={CATEGORIES}
        selectedCategory={selectedCategory}
        cartCount={cartCount}
        isCartOpen={isCartOpen}
        cartAnimating={cartAnimation}
        onSelectCategory={selectCategory}
        onSearch={handleMobileSearch}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Shopping Cart Sheet */}
      <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
        <SheetContent fullScreenMobile className="flex flex-col !max-w-full sm:!max-w-sm p-4 pt-[max(1rem,calc(env(safe-area-inset-top,0px)+0.5rem))] sm:p-6">
          <SheetHeader className="px-0 pr-10"><SheetTitle>Shopping Cart</SheetTitle></SheetHeader>
          <div className="flex-1 overflow-y-auto py-4 px-0">
            {cart.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground dark:text-white">
                <ShoppingCart className="h-16 w-16 mx-auto mb-4 opacity-30" />
                <p>Your cart is empty</p>
              </div>
            ) : (
              <div className="space-y-4">
                {cart.map(item => {
                  const itemUnitPrice = getEffectiveUnitPrice(item);
                  const itemHasDiscount = hasPriceCut(item);
                  const itemShippingFree = !item.shippingType || item.shippingType === 'free' || (item.shippingType === 'fixed' && !item.shippingFee);
                  return (
                    <div key={item._id} className="flex gap-3 p-3 bg-muted rounded-lg">
                      <img src={item.imageUrl} alt={item.name} className="w-16 h-16 object-cover rounded" />
                      <div className="flex-1">
                        <p className="font-medium line-clamp-1">{item.name}</p>
                        {(item.size || item.color) && (
                          <p className="text-xs text-muted-foreground dark:text-white">
                            {item.size && <span>Size: {item.size}</span>}
                            {item.size && item.color && <span> • </span>}
                            {item.color && <span>Color: {item.color}</span>}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          {itemHasDiscount ? (
                            <>
                              <p className="text-sm text-muted-foreground dark:text-white line-through">{formatPrice(item.price)}</p>
                              <p className="text-primary font-semibold">{formatPrice(itemUnitPrice)}</p>
                            </>
                          ) : (
                            <p className="text-primary font-semibold">{formatPrice(itemUnitPrice)}</p>
                          )}
                          {itemShippingFree ? (
                            <span className="text-xs text-orange-600 dark:text-orange-400">Free shipping</span>
                          ) : (
                            <span className="text-xs text-muted-foreground dark:text-white">+{formatPrice(item.shippingFee ?? 0)} shipping</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Button variant="outline" size="icon" className="h-9 w-9 sm:h-7 sm:w-7" onClick={() => updateQuantity(item._id, -1)}><Minus className="h-3.5 w-3.5" /></Button>
                          <span className="w-6 text-center">{item.quantity}</span>
                          <Button variant="outline" size="icon" className="h-9 w-9 sm:h-7 sm:w-7" onClick={() => updateQuantity(item._id, 1)}><Plus className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-9 w-9 sm:h-7 sm:w-7 ml-auto text-destructive" onClick={() => setCart(prev => prev.filter(i => i._id !== item._id))}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {cart.length > 0 && (
            <SheetFooter className="flex-col gap-3 border-t pt-4 sticky bottom-0 bg-background pb-[max(1rem,env(safe-area-inset-bottom,1rem))] shadow-[0_-6px_12px_-3px_rgba(0,0,0,0.08)]">
              {/* Order Summary */}
              <div className="w-full space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground dark:text-white shrink-0">Subtotal</span>
                  <span className="text-right truncate">{formatPrice(cartSubtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground dark:text-white shrink-0">Shipping</span>
                  <span className={`text-right truncate ${hasFreeShipping ? 'text-orange-500 dark:text-orange-400 font-medium' : ''}`}>
                    {hasFreeShipping ? 'Free' : formatPrice(shippingTotal)}
                  </span>
                </div>
                <Separator className="my-1.5" />
                <div className="flex items-center justify-between gap-2 text-base font-semibold">
                  <span className="shrink-0">Total</span>
                  <span className="text-right truncate">{formatPrice(cartTotal)}</span>
                </div>
              </div>
              {/* Order buttons */}
              <div className="w-full flex flex-col items-center gap-3">
                <Button className="w-full" size="lg" onClick={handleCheckout}>
                  Checkout
                </Button>
                <p className="text-sm text-muted-foreground dark:text-white">Or</p>
                <Button
                  className="bg-green-600 hover:bg-green-700 text-white gap-2 w-full"
                  size="lg"
                  onClick={() => handleWhatsAppOrder(cart, cartTotal, shippingTotal)}
                  title="Order via WhatsApp"
                >
                  Order Via
                  <img src="/whatsapp-96.png" alt="WhatsApp" className="w-7 h-7" />
                </Button>
              </div>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>

      {/* Hero Section with scroll effect */}
      <motion.section
        style={isMobile ? undefined : { scale: heroScale, rotate: heroRotate }}
        className="sticky top-0 z-10 bg-black text-primary-foreground py-0 text-center h-[55svh] min-h-[340px] sm:h-[60vh] sm:min-h-0 flex items-center justify-center overflow-hidden"
      >
        {/* Background video (lighter file + poster on mobile) */}
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster="/hero-poster.jpg"
          className="absolute inset-0 w-full h-full object-cover z-0"
        >
          <source src="/hero-mobile.mp4" type="video/mp4" media="(max-width: 767px)" />
          <source src="/hero.mp4" type="video/mp4" />
        </video>
        {/* Overlay */}
        <div className="absolute inset-0 bg-black/40 z-10" />
        {/* Content */}
        <div className="relative z-20 max-w-3xl mx-auto px-4 flex flex-col items-center justify-center h-full">
          <NewYearHeroBadge />
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-3xl sm:text-4xl md:text-5xl font-bold mb-3 sm:mb-4 leading-tight drop-shadow-lg dark:drop-shadow-[0_10px_20px_rgba(255,255,255,0.08)] text-white">
            <TextAnimation
              text="Discover Unique, Handmade"
              variants={{
                hidden: { filter: 'blur(10px)', opacity: 0, y: 20 },
                visible: {
                  filter: 'blur(0px)',
                  opacity: 1,
                  y: 0,
                  transition: { ease: 'linear', duration: 0.5 },
                },
              }}
              classname="font-bold drop-shadow-lg dark:drop-shadow-[0_10px_20px_rgba(255,255,255,0.08)] normal-case text-white"
            />
            <RotatingText
              texts={['Dresses', 'Tops', 'Skirts']}
              mainClassName="px-2 sm:px-2 md:px-3 bg-primary text-primary-foreground overflow-hidden py-0.5 sm:py-1 md:py-2 justify-center rounded-lg"
              staggerFrom="last"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "-120%" }}
              staggerDuration={0.025}
              splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
              transition={{ type: "spring", damping: 30, stiffness: 400 }}
              rotationInterval={2000}
            />
          </div>
        
          <p className="text-base sm:text-xl text-white opacity-90 max-w-2xl mx-auto px-2 drop-shadow-md dark:drop-shadow-[0_6px_12px_rgba(255,255,255,0.06)]">
            Handcrafted styles. Custom fit. Prices you’ll love.
          </p>
        </div>
      </motion.section>

      {/* Customer Reviews Section */}
      <section className="relative z-20 bg-background py-8 sm:py-12 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-center mb-2">What Our Customers Say</h2>
          <p className="text-sm sm:text-base text-muted-foreground text-center dark:text-white">Real reviews from our happy customers</p>
        </div>
        <Marquee pauseOnHover repeat={isMobile ? 2 : 4} className="[--duration:30s]">
          {REVIEWS.map((review) => (
            <ReviewCard key={review.name} {...review} />
          ))}
        </Marquee>
        <div className="hidden sm:block">
          <Marquee pauseOnHover reverse className="[--duration:30s] mt-4">
            {REVIEWS.slice().reverse().map((review) => (
              <ReviewCard key={review.name + '-reverse'} {...review} />
            ))}
          </Marquee>
        </div>
      </section>

       {/* Products Section with scroll effect */}
      <motion.main
        id="products"
        ref={productsRef}
        style={isMobile ? undefined : { scale: productsScale, rotate: productsRotate }}
        className="relative z-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2"
      >
        {!isLoading && !error && products.length > 0 && (
          <>
            <Card className="mb-4 sm:mb-6">
              <CardContent className="p-2.5 sm:p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <Label className="text-sm text-black dark:text-white">Filter</Label>
                  <Select value={categorizeMethod} onValueChange={(v) => setCategorizeMethod(v as any)}>
                    <SelectTrigger className="w-32 sm:w-36 max-w-[11rem] text-black dark:text-white">
                      <SelectValue className="text-black dark:text-white" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">All</SelectItem>
                      <SelectItem value="price">Price</SelectItem>
                      {/* <SelectItem value="availability">Availability</SelectItem> */}
                      <SelectItem value="category">Category</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {categorizeMethod === 'price' && (
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant={sortOrder === 'asc' ? 'default' : 'outline'} onClick={() => setSortOrder('asc')} className="h-9 w-9 sm:h-8 sm:w-8 flex-shrink-0" aria-label="Sort price ascending">
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant={sortOrder === 'desc' ? 'default' : 'outline'} onClick={() => setSortOrder('desc')} className="h-9 w-9 sm:h-8 sm:w-8 flex-shrink-0" aria-label="Sort price descending">
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  {categorizeMethod !== 'none' && (
                    <Button variant="outline" size="sm" onClick={() => { setCategorizeMethod('none'); setSortOrder('asc'); }} className="rounded-md flex-shrink-0">Clear</Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {categorizeMethod === 'none' ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
                {products.map((product, idx) => {
                  const delay = isMobile ? 0 : idx * 0.08;
                  const cardMotion = isMobile
                    ? {
                        initial: { opacity: 0, y: 12 },
                        whileInView: { opacity: 1, y: 0 },
                        transition: { duration: 0.35 },
                        viewport: { once: true, amount: 0.05 },
                      }
                    : {
                        initial: { opacity: 1, y: 40, scale: 0.95, rotate: (idx % 2 === 0 ? -3 : 3) },
                        whileInView: {
                          opacity: 1,
                          y: 0,
                          scale: 1,
                          rotate: 0,
                          transition: {
                            delay,
                            duration: 0.7,
                            type: 'spring' as const,
                            stiffness: 80,
                            damping: 12,
                          },
                        },
                        exit: {
                          opacity: 0,
                          y: 40,
                          scale: 0.95,
                          rotate: (idx % 2 === 0 ? -3 : 3),
                          transition: {
                            delay,
                            duration: 0.7,
                            type: 'spring' as const,
                            stiffness: 80,
                            damping: 12,
                          },
                        },
                        viewport: { once: false, amount: 0.2 },
                      };
                  return (
                    <motion.div key={product._id} {...cardMotion}>
                      <ProductCard product={product} onOpenModal={openProductModal} />
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              Object.entries(displayGroups || {}).map(([label, items]) => (
                <motion.section
                  key={label}
                  className="mb-6 sm:mb-8"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: isMobile ? 0 : 0.05 }}>
                    <Card className="mb-3">
                      <CardContent className="flex items-center justify-between py-2.5 px-3 sm:py-3 sm:px-4">
                        <span className="text-base sm:text-lg font-semibold text-black dark:text-white">{label}</span>
                        <span className="text-sm text-muted-foreground dark:text-white">({items.length})</span>
                      </CardContent>
                    </Card>
                  </motion.div>
                  <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
                    {items.map((product, idx) => (
                      <motion.div key={(product as any)._id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: isMobile ? 0 : idx * 0.04 }}>
                        <ProductCard product={product as any} onOpenModal={openProductModal} />
                      </motion.div>
                    ))}
                  </div>
                </motion.section>
              ))
            )}
          </>
        )}
      </motion.main>

      {/* Footer Section with scroll effect */}
      <motion.footer
        style={isMobile ? undefined : { scale: footerScale, rotate: footerRotate }}
        className="relative z-30 bg-card border-t pt-8 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:py-12"
      >
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 sm:gap-8">
          <div className="col-span-2 md:col-span-1">
            <img src="/logo-256.png" alt="Handmade Threads Logo" loading="lazy" className="h-12 w-12 sm:h-20 sm:w-20 mb-2" />
            <p className="text-sm sm:text-base text-muted-foreground dark:text-white">Every piece is crafted with care, bringing traditional craftsmanship to your wardrobe.</p>
          </div>
            <div>
            <h4 className="font-semibold mb-3 sm:mb-4">Categories</h4>
            <ul className="space-y-2">
              {CATEGORIES.slice(1).map(cat => (
                <li key={cat}><Button variant="link" className="p-0 h-auto text-muted-foreground dark:text-white" onClick={() => { selectCategory(cat.toLowerCase()); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{cat}</Button></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-3 sm:mb-4">Policies</h4>
            <ul className="space-y-2">
              {getPolicyLinks().map(policy => (
                <li key={policy.type}><a href={policy.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground dark:text-white hover:text-foreground transition-colors text-sm">{policy.title}</a></li>
              ))}
            </ul>
          </div>
          <div className="col-span-2 md:col-span-1">
            <h4 className="font-semibold mb-3 sm:mb-4">Contact</h4>
            <ul className="space-y-2 text-muted-foreground dark:text-white text-sm">
              <li>Email: contact@ridinuul.com</li>
              <li>Phone: +94 71 237 6114</li>
              <li>Address: 2/5 Maharagewatha Delgahawatha, Angoda, Kotikwatta, Sri Lanka</li>
            </ul>
          </div>
        </div>
        <Separator className="my-6 sm:my-8 max-w-7xl mx-auto" />
        <p className="text-center text-xs sm:text-sm text-muted-foreground dark:text-white px-4">&copy; 2026 ridinuul.com All rights reserved.</p>
      </motion.footer>

      {/* Product Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(open) => !open && closeProductModal()}>
        <DialogContent className="w-[94vw] max-w-md sm:max-w-3xl mx-auto max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto p-4 pb-3 sm:p-6 rounded-2xl sm:rounded-xl [&>button]:border [&>button]:border-input [&>button]:rounded-md [&>button]:p-2 [&>button]:hover:bg-muted">
          {selectedProduct && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <DialogHeader>
                <DialogTitle className="text-xl sm:text-2xl pr-10 leading-snug">{selectedProduct.name}</DialogTitle>
              </DialogHeader>
              <div className="grid md:grid-cols-2 gap-4 sm:gap-6 mt-3 sm:mt-4">
                {/* Product Image Gallery */}
                <ProductImageGallery
                  product={selectedProduct}
                  recoloredImages={recoloredImages}
                  recolorStatus={recolorStatus}
                  currentImageIndex={currentImageIndex}
                  onImageChange={setCurrentImageIndex}
                />

                {/* Product Details */}
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">{selectedProduct.category}</Badge>
                    {selectedProduct.customTag && (
                      <Badge
                        style={{
                          backgroundColor: selectedProduct.customTagBgColor || undefined,
                          color: selectedProduct.customTagTextColor || undefined,
                          borderColor: selectedProduct.customTagBgColor || undefined,
                        }}
                      >
                        {selectedProduct.customTag}
                      </Badge>
                    )}
                  </div>
                  {hasPriceCut(selectedProduct) ? (
                    <div className="flex items-center gap-2">
                      <p className="text-lg text-muted-foreground dark:text-white line-through">{formatPrice(selectedProduct.price)}</p>
                      <p className="text-3xl font-bold text-primary">{formatPrice(getEffectiveUnitPrice(selectedProduct))}</p>
                    </div>
                  ) : (
                    <p className="text-3xl font-bold text-primary">{formatPrice(getEffectiveUnitPrice(selectedProduct))}</p>
                  )}
                  {/* Shipping Info */}
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant={selectedProduct.shippingType === 'free' || !selectedProduct.shippingFee ? 'default' : 'secondary'}
                      className={selectedProduct.shippingType === 'free' || !selectedProduct.shippingFee ? 'bg-orange-500 hover:bg-orange-600' : ''}
                    >
                      {getShippingLabel(selectedProduct.shippingType, selectedProduct.shippingFee)}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground dark:text-white">{selectedProduct.description}</p>

                  <Separator />

                  {/* Size Selection */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Size <span className="text-destructive">*</span>
                    </label>
                    <div className={`flex flex-wrap gap-2 ${sizeError ? 'p-1 rounded-lg ring-2 ring-destructive' : ''}`}>
                      {SIZES.map(size => (
                        <Button
                          key={size}
                          variant={selectedSize === size ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => { setSelectedSize(size); setSizeError(false); }}
                          className="min-w-[3rem] min-h-10 sm:min-h-9"
                        >
                          {size}
                        </Button>
                      ))}
                    </div>
                    {sizeError && (
                      <p className="text-destructive text-sm flex items-center gap-1">
                        <span>⚠</span>
                        <span>Please select a size before adding to cart.</span>
                      </p>
                    )}
                  </div>

                  {/* Color Selection */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Color <span className="text-muted-foreground font-normal">(Optional)</span> {recolorStatus === 'loading' && '(Loading AI...)'}</label>
                    <div className="flex flex-wrap gap-2">
                      {COLORS.map(color => (
                        <button
                          key={color.name}
                          onClick={() => handleColorSelect(color.name, color.value)}
                          disabled={recolorStatus === 'loading' || recolorStatus === 'processing'}
                          className={`w-9 h-9 sm:w-8 sm:h-8 rounded-full border-2 transition-all disabled:opacity-50 ${
                            selectedColor === color.name
                              ? 'ring-2 ring-primary ring-offset-2'
                              : 'border-muted hover:scale-110'
                          }`}
                          style={{ backgroundColor: color.value }}
                          title={color.name}
                          aria-label={`Select color ${color.name}`}
                        />
                      ))}
                    </div>
                    {selectedColor && (
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-muted-foreground dark:text-white">Selected: {selectedColor}</p>
                        {recoloredImages[currentImageIndex] && (
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={clearCurrentRecolor}>
                            Reset
                          </Button>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                      ⚠️ AI color previews are for Reference Only and may not always display correctly. The final product color may vary slightly.
                    </p>
                  </div>

                  {/* Quantity Selection */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Quantity</label>
                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        disabled={quantity <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-12 text-center text-lg font-medium">{quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setQuantity(quantity + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <Separator />

                  {/* Add to Cart Button (sticky on mobile so it stays reachable) */}
                  <div className="sticky bottom-0 z-10 -mx-1 -mb-1 bg-background pt-2 pb-1">
                    <Button
                      size="lg"
                      className="w-full"
                      disabled={selectedProduct.inStock === false}
                      onClick={handleAddFromModal}
                    >
                      {selectedProduct.inStock === false ? 'Out of Stock' : `Add to Cart - ${formatPrice(getEffectiveUnitPrice(selectedProduct) * quantity)}`}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </DialogContent>
      </Dialog>

      {/* Checkout Form Modal */}
      <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 sm:!left-[50%] sm:!top-[50%] sm:!translate-x-[-50%] sm:!translate-y-[-50%] w-full h-[100dvh] max-h-[100dvh] !max-w-full sm:max-w-lg sm:h-auto sm:max-h-[90vh] flex flex-col !p-4 !pt-[max(1rem,calc(env(safe-area-inset-top,0px)+0.5rem))] sm:!p-6 [&>button]:border [&>button]:border-input [&>button]:rounded-md [&>button]:p-2 [&>button]:hover:bg-muted">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-xl sm:text-2xl pr-10">Checkout</DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleCheckoutSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto space-y-4 mt-3 sm:mt-4 pr-1">
            {/* Order Summary */}
              <div className="bg-muted rounded-lg p-4 space-y-2">
              <h4 className="font-semibold text-sm">Order Summary</h4>
              {cart.map(item => (
                <div key={item._id} className="flex justify-between gap-2 text-sm">
                  <span className="text-muted-foreground dark:text-white min-w-0 break-words">
                    {item.name} x{item.quantity}
                    {item.size && <span className="ml-1">(Size: {item.size})</span>}
                    {item.color && <span className="ml-1">(Color: {item.color})</span>}
                  </span>
                  <span className="shrink-0">{formatPrice(getEffectiveUnitPrice(item) * item.quantity)}</span>
                </div>
              ))}
              <Separator className="my-2" />
              <div className="flex justify-between text-sm text-muted-foreground dark:text-white">
                <span>Subtotal</span>
                <span>{formatPrice(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground dark:text-white">
                <span>Shipping</span>
                <span className={hasFreeShipping ? 'text-orange-500 dark:text-orange-400 font-medium' : ''}>
                  {hasFreeShipping ? 'Free' : formatPrice(shippingTotal)}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between font-semibold">
                <span>Total</span>
                <span>{formatPrice(cartTotal)}</span>
              </div>
            </div>
            <div>
              <p className="text-sm sm:text-base text-muted-foreground dark:text-white">Every piece is crafted with care, bringing traditional craftsmanship to your wardrobe.</p>
            </div>

            <Separator />

            {/* Customer Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label htmlFor="first_name">First Name *</Label>
                <Input
                  id="first_name"
                  autoComplete="given-name"
                  value={checkoutForm.first_name}
                  onChange={(e) => updateCheckoutForm('first_name', e.target.value)}
                  placeholder="John"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last Name *</Label>
                <Input
                  id="last_name"
                  autoComplete="family-name"
                  value={checkoutForm.last_name}
                  onChange={(e) => updateCheckoutForm('last_name', e.target.value)}
                  placeholder="Doe"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={checkoutForm.email}
                onChange={(e) => updateCheckoutForm('email', e.target.value)}
                placeholder="john@example.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number *</Label>
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={checkoutForm.phone}
                onChange={(e) => updateCheckoutForm('phone', e.target.value)}
                placeholder="0771234567"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address *</Label>
              <Input
                id="address"
                autoComplete="street-address"
                value={checkoutForm.address}
                onChange={(e) => updateCheckoutForm('address', e.target.value)}
                placeholder="No. 1, Example Street"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">City *</Label>
              <Input
                id="city"
                autoComplete="address-level2"
                value={checkoutForm.city}
                onChange={(e) => updateCheckoutForm('city', e.target.value)}
                placeholder="Colombo"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Order Notes (Optional)</Label>
              <textarea
                id="notes"
                value={checkoutForm.notes}
                onChange={(e) => updateCheckoutForm('notes', e.target.value)}
                placeholder="Any special instructions for your order..."
                className="flex min-h-[88px] w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground dark:placeholder:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              />
            </div>
            </div>

            {/* Action buttons footer */}
            <div className="shrink-0 border-t pt-3 sm:pt-4 bg-background pb-[max(0.75rem,env(safe-area-inset-bottom,0.75rem))] shadow-[0_-6px_12px_-3px_rgba(0,0,0,0.08)]">
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 h-11"
                  onClick={() => setIsCheckoutOpen(false)}
                  disabled={isProcessingPayment}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 h-11"
                  disabled={isProcessingPayment}
                >
                  {isProcessingPayment ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    `Pay ${formatPrice(cartTotal)}`
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <WhatsAppChat product={selectedProduct} />

      {/* Happy New Year 2027 — rolling festive artifacts and confetti (holiday window only) */}
      <NewYearCelebration />
    </div>
  );
}

// Product Image Gallery Component
interface ProductImageGalleryProps {
  product: Product;
  recoloredImages: Record<number, string>;
  recolorStatus: LoadingStatus;
  currentImageIndex: number;
  onImageChange: (index: number) => void;
}

function ProductImageGallery({ 
  product, 
  recoloredImages, 
  recolorStatus, 
  currentImageIndex, 
  onImageChange 
}: ProductImageGalleryProps) {
  // Combine main image with additional images
  const allImages = useMemo(() => {
    const images = [product.imageUrl];
    if (product.images && product.images.length > 0) {
      images.push(...product.images);
    }
    return images.filter(Boolean) as string[];
  }, [product.imageUrl, product.images]);

  const hasMultipleImages = allImages.length > 1;
  // Use recolored image for current index if available, otherwise show original
  const currentImage = recoloredImages[currentImageIndex] || allImages[currentImageIndex] || '/placeholder.jpg';
  const touchStartX = useRef<number | null>(null);

  const goToPrevious = useCallback(() => {
    onImageChange(currentImageIndex === 0 ? allImages.length - 1 : currentImageIndex - 1);
  }, [currentImageIndex, allImages.length, onImageChange]);

  const goToNext = useCallback(() => {
    onImageChange(currentImageIndex === allImages.length - 1 ? 0 : currentImageIndex + 1);
  }, [currentImageIndex, allImages.length, onImageChange]);

  return (
    <div className="space-y-3">
      {/* Main Image */}
      <div
        className="relative aspect-square touch-pan-y select-none"
        onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (!hasMultipleImages || touchStartX.current === null) return;
          const deltaX = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(deltaX) > 45) {
            if (deltaX < 0) goToNext();
            else goToPrevious();
          }
        }}
      >
        <AnimatePresence mode="wait">
          <motion.img
            key={currentImage}
            src={currentImage}
            alt={`${product.name} - Image ${currentImageIndex + 1}`}
            draggable={false}
            className="w-full h-full object-cover transition-opacity duration-300 rounded-lg shadow-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        </AnimatePresence>

        {/* Navigation Arrows */}
        {hasMultipleImages && (
          <>
            <Button
              variant="outline"
              size="icon"
              className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-background/80 backdrop-blur-sm hover:bg-background"
              onClick={goToPrevious}
              aria-label="Previous image"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-background/80 backdrop-blur-sm hover:bg-background"
              onClick={goToNext}
              aria-label="Next image"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </>
        )}

        {/* Loading Overlay */}
        {(recolorStatus === 'loading' || recolorStatus === 'processing') && (
          <div className="absolute inset-0 bg-black/30 flex flex-col items-center justify-center gap-2 rounded-lg">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
            <span className="text-white text-sm">
              {recolorStatus === 'loading' ? 'Loading AI model...' : 'Applying color...'}
            </span>
          </div>
        )}

        {/* Out of Stock Overlay */}
        {product.inStock === false && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
            <Badge variant="secondary" className="text-lg">Out of Stock</Badge>
          </div>
        )}

        {/* Image Counter */}
        {hasMultipleImages && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
            {currentImageIndex + 1} / {allImages.length}
          </div>
        )}
      </div>

      {/* Thumbnail Strip */}
      {hasMultipleImages && (
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {allImages.map((img, idx) => (
            <button
              key={idx}
              onClick={() => onImageChange(idx)}
              aria-label={`View image ${idx + 1}`}
              className={`relative flex-shrink-0 w-16 h-16 rounded-md overflow-hidden border-2 transition-all ${
                idx === currentImageIndex 
                  ? 'border-primary ring-2 ring-primary/20' 
                  : 'border-transparent hover:border-muted-foreground/30'
              }`}
            >
              <img
                src={recoloredImages[idx] || img}
                alt={`${product.name} thumbnail ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {/* Indicator for recolored images */}
              {recoloredImages[idx] && (
                <div className="absolute bottom-0.5 right-0.5 w-2 h-2 bg-primary rounded-full" title="Color applied" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductCard({ product, onOpenModal }: { product: Product; onOpenModal: (p: Product) => void }) {
  const imageUrl = product.imageUrl || '/placeholder.jpg';
  const productPrice = getEffectiveUnitPrice(product);
  const productHasDiscount = hasPriceCut(product);
  const isFreeShipping = !product.shippingType || product.shippingType === 'free' || (product.shippingType === 'fixed' && !product.shippingFee);
  const customTagStyle = {
    backgroundColor: product.customTagBgColor || undefined,
    color: product.customTagTextColor || undefined,
    borderColor: product.customTagBgColor || undefined,
  };

  const handleOpenModal = (event: React.MouseEvent) => {
    event.stopPropagation();
    onOpenModal(product);
  };

  return (
    <MagicCard
      className="overflow-hidden group cursor-pointer active:scale-[0.99] transition-transform"
      role="button"
      tabIndex={0}
      aria-label={`View ${product.name}`}
      onClick={() => onOpenModal(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenModal(product);
        }
      }}
    >
      <div className="relative aspect-square overflow-hidden">
        <img
          src={imageUrl}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {product.inStock === false && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><Badge variant="secondary">Out of Stock</Badge></div>}
        {/* Free shipping badge on image */}
        {isFreeShipping && product.inStock !== false && (
          <Badge className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-orange-500 hover:bg-orange-600 text-white text-[10px] sm:text-xs px-1.5 sm:px-2.5">
            Free Shipping
          </Badge>
        )}
        {product.customTag && product.inStock !== false && (
          <Badge className={`absolute top-1.5 sm:top-2 text-[10px] sm:text-xs px-1.5 sm:px-2.5 ${isFreeShipping ? 'right-1.5 sm:right-2' : 'left-1.5 sm:left-2'}`} style={customTagStyle}>
            {product.customTag}
          </Badge>
        )}
      </div>
      <CardContent className="p-2.5 sm:p-4">
        <div className="flex items-center gap-1 sm:gap-2 mb-1.5 sm:mb-2 flex-wrap">
          <Badge variant="outline" className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5">{product.category}</Badge>
          {!isFreeShipping && (
            <Badge variant="secondary" className="text-[10px] sm:text-xs px-1.5 sm:px-2.5 py-0.5">
              +{formatPrice(product.shippingFee ?? 0)} shipping
            </Badge>
          )}
        </div>
        <h3 className="font-semibold text-sm sm:text-base line-clamp-1 leading-snug">{product.name}</h3>
        <p className="hidden sm:block text-sm text-muted-foreground dark:text-white line-clamp-2 mt-1">{product.description}</p>
        <div className="mt-2.5 sm:mt-4">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              {productHasDiscount && (
                <span className="text-xs sm:text-sm text-muted-foreground dark:text-white line-through">{formatPrice(product.price)}</span>
              )}
              <span className="text-sm sm:text-xl font-bold whitespace-nowrap leading-tight">{formatPrice(productPrice)}</span>
            </div>
            <Button
              size="sm"
              disabled={product.inStock === false}
              className="hidden sm:inline-flex px-3 shrink-0"
              onClick={handleOpenModal}
            >
              View
            </Button>
          </div>
          <div className="mt-2 flex items-stretch justify-center gap-1.5 sm:hidden">
            <Button
              size="sm"
              variant="outline"
              disabled={product.inStock === false}
              className="h-8 shrink-0 px-2.5 text-xs"
              onClick={handleOpenModal}
            >
              View
            </Button>
            <Button
              size="sm"
              disabled={product.inStock === false}
              className="h-8 w-8 shrink-0 px-0"
              onClick={handleOpenModal}
              aria-label="Add to Cart"
              title="Add to Cart"
            >
              <ShoppingCart className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </MagicCard>
  );
}

function ReviewCard({ name, review, rating }: { name: string; review: string; rating: number }) {
  return (
    <div className="w-[260px] sm:w-[300px] flex-shrink-0 rounded-xl border bg-card p-3 sm:p-4 shadow-sm dark:shadow-[0_1px_2px_rgba(255,255,255,0.04)]">
      <div className="flex items-center gap-2 mb-2">
        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-primary/10 flex items-center justify-center">
          <span className="text-primary font-semibold">{name.charAt(0)}</span>
        </div>
        <div>
          <p className="font-medium text-sm">{name}</p>
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} className={i < rating ? 'text-yellow-500' : 'text-muted-foreground/30 dark:text-white/30'}>★</span>
            ))}
          </div>
        </div>
      </div>
      <p className="text-xs sm:text-sm text-muted-foreground dark:text-white">{review}</p>
    </div>
  );
}

export default App;
