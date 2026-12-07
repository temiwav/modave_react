import { useCart } from '@/context/CartProvider'
import { useShopUi } from '@/context/ShopUiProvider'
import { useToast } from '@/context/ToastProvider'
import type { Product } from '@/types'

/** Add-to-cart with toast feedback + cart drawer open — the original UX. */
export function useAddToCart() {
  const cart = useCart()
  const ui = useShopUi()
  const { toast } = useToast()

  return (product: Product, quantity = 1, variant?: { size?: string; color?: string }) => {
    if (product.stockStatus === 'out_of_stock') {
      toast('This item is currently out of stock.', 'error')
      return false
    }
    cart.add(product, quantity, variant)
    toast(`${product.name} added to cart.`, 'success')
    ui.setCartOpen(true)
    return true
  }
}
