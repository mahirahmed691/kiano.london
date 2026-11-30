import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProviders } from '@/components/auth/AppProviders'
import { Layout } from '@/components/layout/Layout'
import { CartProvider } from '@/lib/cart'
import { WordProvider } from '@/lib/word-state'
import { QuickAddProvider } from '@/lib/quickAdd'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { AccountPage } from '@/pages/AccountPage'
import { AdminAccountsPage } from '@/pages/AdminAccountsPage'
import { AdminCutsBookPage } from '@/pages/AdminCutsBookPage'
import { AdminCutsPage } from '@/pages/AdminCutsPage'
import { AdminDiaryBookPage } from '@/pages/AdminDiaryBookPage'
import { AdminDiaryPage } from '@/pages/AdminDiaryPage'
import { AdminCodesPage } from '@/pages/AdminCodesPage'
import { AdminFieldPage } from '@/pages/AdminFieldPage'
import { AdminFiguresPage } from '@/pages/AdminFiguresPage'
import { AdminInvoicePage } from '@/pages/AdminInvoicePage'
import { AdminInvoicesBookPage } from '@/pages/AdminInvoicesBookPage'
import { AdminInvoicesPage } from '@/pages/AdminInvoicesPage'
import { AdminLinePage } from '@/pages/AdminLinePage'
import { AdminListPage } from '@/pages/AdminListPage'
import { AdminMembersPage } from '@/pages/AdminMembersPage'
import { AdminPage } from '@/pages/AdminPage'
import { AdminPlatesPage } from '@/pages/AdminPlatesPage'
import { AdminPricesPage } from '@/pages/AdminPricesPage'
import { AdminWorkBoxPage } from '@/pages/AdminWorkBoxPage'
import { AdminWorkCardPage } from '@/pages/AdminWorkCardPage'
import { AdminWorkPage } from '@/pages/AdminWorkPage'
import { AdminWorkTablePage } from '@/pages/AdminWorkTablePage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { CollectionPage } from '@/pages/CollectionPage'
import { CraftsmanshipDetailsPage } from '@/pages/CraftsmanshipDetailsPage'
import { CraftsmanshipPage } from '@/pages/CraftsmanshipPage'
import { DeliveryPage } from '@/pages/DeliveryPage'
import { SizeGuidePage } from '@/pages/SizeGuidePage'
import { CookiesPage } from '@/pages/CookiesPage'
import { HomePage } from '@/pages/HomePage'
import { LettersConfirmedPage } from '@/pages/LettersConfirmedPage'
import { LettersUnsubscribedPage } from '@/pages/LettersUnsubscribedPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OrderCardPage } from '@/pages/OrderCardPage'
import { OrderConfirmedPage } from '@/pages/OrderConfirmedPage'
import { OrderInvoicePage } from '@/pages/OrderInvoicePage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { ProductPage } from '@/pages/ProductPage'
import { ReservationPage } from '@/pages/ReservationPage'
import { ReturnsPage } from '@/pages/ReturnsPage'
import { ScentPage } from '@/pages/ScentPage'
import { ScentPiecePage } from '@/pages/ScentPiecePage'
import { ShopPage } from '@/pages/ShopPage'
import { SignInPage } from '@/pages/SignInPage'
import { SignUpPage } from '@/pages/SignUpPage'
import { StillsPage } from '@/pages/StillsPage'
import { StoryPage } from '@/pages/StoryPage'
import { TermsPage } from '@/pages/TermsPage'
import { VisitPage } from '@/pages/VisitPage'

export default function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <WordProvider>
          <CartProvider>
            <QuickAddProvider>
              <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/shop/:id" element={<ProductPage />} />
                <Route path="/collection" element={<CollectionPage />} />
                <Route path="/collection/:id" element={<ProductPage />} />
                <Route path="/scent" element={<ScentPage />} />
                <Route path="/scent/:id" element={<ScentPiecePage />} />
                <Route path="/stills" element={<StillsPage />} />
                <Route path="/story" element={<StoryPage />} />
                <Route path="/craftsmanship" element={<CraftsmanshipPage />} />
                <Route path="/craftsmanship-details" element={<CraftsmanshipDetailsPage />} />
                <Route path="/contact" element={<VisitPage />} />
                <Route path="/visit" element={<Navigate to="/contact" replace />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order/confirmed" element={<OrderConfirmedPage />} />
                <Route path="/order/invoice" element={<OrderInvoicePage />} />
                <Route path="/order/card" element={<OrderCardPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminPage />} />
                  <Route path="figures" element={<AdminFiguresPage />} />
                  <Route path="cuts" element={<AdminCutsPage />} />
                  <Route path="cuts/book" element={<AdminCutsBookPage />} />
                  <Route path="prices" element={<AdminPricesPage />} />
                  <Route path="accounts" element={<AdminAccountsPage />} />
                  <Route path="invoices" element={<AdminInvoicesPage />} />
                  <Route path="invoices/book" element={<AdminInvoicesBookPage />} />
                  <Route path="invoices/:number" element={<AdminInvoicePage />} />
                  <Route path="work" element={<AdminWorkPage />} />
                  <Route path="work/table" element={<AdminWorkTablePage />} />
                  <Route path="work/box" element={<AdminWorkBoxPage />} />
                  <Route path="work/card" element={<AdminWorkCardPage />} />
                  <Route path="members" element={<AdminMembersPage />} />
                  <Route path="list" element={<AdminListPage />} />
                  <Route path="plates" element={<AdminPlatesPage />} />
                  <Route path="field" element={<AdminFieldPage />} />
                  <Route path="codes" element={<AdminCodesPage />} />
                  <Route path="diary" element={<AdminDiaryPage />} />
                  <Route path="diary/book" element={<AdminDiaryBookPage />} />
                  <Route path="line" element={<AdminLinePage />} />
                </Route>
                <Route path="/cookies" element={<CookiesPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/reservation" element={<ReservationPage />} />
                <Route path="/returns" element={<ReturnsPage />} />
                <Route path="/delivery" element={<DeliveryPage />} />
                <Route path="/shipping" element={<DeliveryPage />} />
                <Route path="/size-guide" element={<SizeGuidePage />} />
                <Route path="/letters/confirmed" element={<LettersConfirmedPage />} />
                <Route path="/letters/unsubscribed" element={<LettersUnsubscribedPage />} />
                <Route path="/sign-in/*" element={<SignInPage />} />
                <Route path="/sign-up/*" element={<SignUpPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
            </QuickAddProvider>
          </CartProvider>
        </WordProvider>
      </AppProviders>
    </BrowserRouter>
  )
}
