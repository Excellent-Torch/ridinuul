import { useRef, useState, type ComponentType, type FormEvent } from 'react';
import { Check, Home, LayoutGrid, Search, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

type SheetName = 'categories' | 'search' | null;
type NavTab = 'home' | 'categories' | 'search' | 'cart';

interface MobileBottomNavProps {
  categories: readonly string[];
  selectedCategory: string;
  cartCount: number;
  isCartOpen?: boolean;
  cartAnimating?: boolean;
  onSelectCategory: (category: string) => void;
  onSearch: (query: string) => void;
  onOpenCart: () => void;
}

interface NavButtonProps {
  label: string;
  icon: ComponentType<{ className?: string }>;
  active: boolean;
  onClick: () => void;
  ariaLabel?: string;
  current?: boolean;
  expanded?: boolean;
  badge?: number;
  bounce?: boolean;
}

function NavButton({
  label,
  icon: Icon,
  active,
  onClick,
  ariaLabel,
  current,
  expanded,
  badge,
  bounce,
}: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      aria-current={current ? 'page' : undefined}
      aria-expanded={expanded}
      className={cn(
        'group flex min-w-0 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      <span
        className={cn(
          'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors',
          active ? 'bg-primary/10' : 'group-hover:bg-muted'
        )}
      >
        <Icon className={cn('h-5 w-5', bounce && 'animate-bounce')} />
        {!!badge && badge > 0 && (
          <span className="absolute right-2 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground ring-2 ring-card">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
      <span className="max-w-full truncate leading-none">{label}</span>
    </button>
  );
}

const sheetContentClassName =
  'mx-auto w-full max-w-lg rounded-t-2xl border-x p-4 pb-[max(1rem,env(safe-area-inset-bottom,1rem))] sm:p-5';

export default function MobileBottomNav({
  categories,
  selectedCategory,
  cartCount,
  isCartOpen = false,
  cartAnimating = false,
  onSelectCategory,
  onSearch,
  onOpenCart,
}: MobileBottomNavProps) {
  const [openSheet, setOpenSheet] = useState<SheetName>(null);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeTab: NavTab = openSheet ?? (isCartOpen ? 'cart' : 'home');

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: string) => {
    setOpenSheet(null);
    onSelectCategory(category);
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    setOpenSheet(null);
    onSearch(query);
  };

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md dark:shadow-[0_-4px_16px_rgba(0,0,0,0.35)] md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-4 px-1">
          <NavButton
            label="Home"
            icon={Home}
            active={activeTab === 'home'}
            current={activeTab === 'home'}
            onClick={scrollToTop}
          />
          <NavButton
            label="Categories"
            icon={LayoutGrid}
            active={activeTab === 'categories'}
            expanded={openSheet === 'categories'}
            onClick={() => setOpenSheet('categories')}
          />
          <NavButton
            label="Search"
            icon={Search}
            active={activeTab === 'search'}
            expanded={openSheet === 'search'}
            onClick={() => setOpenSheet('search')}
          />
          <NavButton
            label="Cart"
            icon={ShoppingCart}
            active={activeTab === 'cart'}
            badge={cartCount}
            bounce={cartAnimating}
            ariaLabel="Open cart"
            onClick={onOpenCart}
          />
        </div>
      </nav>

      <Sheet
        open={openSheet === 'categories'}
        onOpenChange={(open) => setOpenSheet(open ? 'categories' : null)}
      >
        <SheetContent side="bottom" className={sheetContentClassName}>
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Shop by Category</SheetTitle>
          </SheetHeader>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {categories.map((cat) => {
              const value = cat.toLowerCase();
              const isActive = selectedCategory === value;
              return (
                <Button
                  key={cat}
                  variant={isActive ? 'default' : 'outline'}
                  className="h-12 w-full justify-center gap-2"
                  aria-pressed={isActive}
                  onClick={() => handleSelectCategory(value)}
                >
                  {cat}
                  {isActive && <Check className="h-4 w-4" />}
                </Button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={openSheet === 'search'}
        onOpenChange={(open) => setOpenSheet(open ? 'search' : null)}
      >
        <SheetContent
          side="bottom"
          className={sheetContentClassName}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchInputRef.current?.focus();
          }}
        >
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Search Products</SheetTitle>
          </SheetHeader>
          <form onSubmit={handleSearchSubmit} className="mt-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground dark:text-white" />
              <Input
                ref={searchInputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search dresses, tops, skirts..."
                className="pl-10"
                enterKeyHint="search"
                aria-label="Search products"
              />
            </div>
            <Button type="submit" className="mt-3 h-11 w-full">
              Search
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
