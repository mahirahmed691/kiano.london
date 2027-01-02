import { WovenLabel } from '@/components/brand/WovenLabel'
import { LocalPrice } from '@/components/product/LocalPrice'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { sizeChart } from '@/data/sizing'
import { EidLine } from '@/components/product/EidLine'
import { FitFinder } from '@/components/product/FitFinder'
import { HouseSizePrefill } from '@/components/account/HouseSizePrefill'
import { WaitForm } from '@/components/visit/WaitForm'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { HowItArrives } from '@/components/editorial/HowItArrives'
import { NightMotto } from '@/components/editorial/NightMotto'
import { ProductGrid } from '@/components/product/ProductGrid'
import { ClothZoom } from '@/components/product/ClothZoom'
import { PieceHero, ProductPlate } from '@/components/product/ProductPlate'
import { HowToMeasure } from '@/components/product/HowToMeasure'
import { SizeGuide } from '@/components/product/SizeGuide'
import { Button, TextLink } from '@/components/ui/Button'
import { Container, Section } from '@/components/ui/Container'
import { Body, Display, Eyebrow } from '@/components/ui/Heading'
import { Reveal } from '@/components/ui/Reveal'
import { offerPolicies } from '@/lib/offer-policies'
import { Rule } from '@/components/ui/Rule'
import { packingNote } from '@/data/packing'
import { deliveryLine, madeToOrderLine } from '@/data/shipping'
import { returnsShort } from '@/data/policies'
import { site } from '@/data/site'
import {
  clothSwatch,
  colourVariants,
  getProduct,
  productPath,
  productLineName,
  relatedProducts,
  thobeSizes,
  type Product,
  type ThobeSize,
} from '@/data/products'
import { useCart } from '@/lib/cart'
import { cn } from '@/lib/cn'
import { clerkEnabled } from '@/lib/clerk'
import { asThobeSize, readStoredSize, writeStoredSize } from '@/lib/house-profile'
import { ShareLink } from '@/components/ui/ShareLink'
import { SITE_URL } from '@/lib/seo'
import { getShareMeta } from '@/lib/share'
import { usePageMeta } from '@/lib/usePageMeta'
import { remainingCopy, useProductStock } from '@/lib/useProductStock'
import { NotFoundPage } from '@/pages/NotFoundPage'

export function ProductPage() {
  const { id } = useParams()
  const { search, hash } = useLocation()
  const product = getProduct(id)
  const { add, items, setOpen, open } = useCart()
  const [size, setSize] = useState<ThobeSize | ''>('')
  const [guideOpen, setGuideOpen] = useState(false)
  const [showBar, setShowBar] = useState(false)
  const [looking, setLooking] = useState<number | null>(null)
  const [justAdded, setJustAdded] = useState(false)
  const [finding, setFinding] = useState(false)
  const measure = size ? sizeChart.find((row) => row.size === size) : undefined

  useEffect(() => {
    if (!justAdded) return
    const timer = window.setTimeout(() => setJustAdded(false), 1800)
    return () => window.clearTimeout(timer)
  }, [justAdded])
  const stock = useProductStock(product?.id ?? '')
  const heroRef = useRef<HTMLElement>(null)
  const buyRef = useRef<HTMLDivElement>(null)
  const related = useMemo(
    () => (product ? relatedProducts(product.id).slice(0, 3) : []),
    [product],
  )
  const variants = useMemo(() => (product ? colourVariants(product) : []), [product])

  const share = getShareMeta(product ? productPath(product) : '/shop')
  usePageMeta(
    product
      ? share
      : {
          title: 'Kiano London',
          description: 'This piece is not in the collection.',
          path: '/shop',
        },
  )

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fromSize = Number(params.get('size'))
    const named = asThobeSize(fromSize)
    if (named) {
      setSize(named)
      writeStoredSize(named)
    } else {
      setSize(readStoredSize() ?? '')
    }
    setGuideOpen(false)
    setLooking(null)
    setShowBar(false)
    if (named && params.get('add') === '1' && product) {
      const held = items.some((line) => line.productId === product.id && line.size === named)
      if (!held) add(product.id, named)
      else setOpen(true)
      params.delete('add')
      const query = params.toString()
      window.history.replaceState({}, '', `${productPath(product)}${query ? `?${query}` : ''}`)
    }
    // Native add-to-bag lands here with ?add=1; ignore later cart identity changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id])

  const chooseSize = useCallback((value: ThobeSize) => {
    setSize(value)
    writeStoredSize(value)
  }, [])

  useEffect(() => {
    if (!product) return
    document.documentElement.classList.add('snap-product')
    return () => document.documentElement.classList.remove('snap-product')
  }, [product?.id])

  useEffect(() => {
    const buy = buyRef.current
    const hero = heroRef.current
    if (!buy || !hero) return
    let buyVisible = false
    let heroVisible = true
    const sync = () => setShowBar(!heroVisible && !buyVisible)
    const buyObs = new IntersectionObserver(
      ([entry]) => {
        buyVisible = entry.isIntersecting
        sync()
      },
      { threshold: 0.15 },
    )
    const heroObs = new IntersectionObserver(
      ([entry]) => {
        heroVisible = entry.isIntersecting
        sync()
      },
      { threshold: 0.05 },
    )
    buyObs.observe(buy)
    heroObs.observe(hero)
    return () => {
      buyObs.disconnect()
      heroObs.disconnect()
    }
  }, [product?.id])

  if (!product) {
    return <NotFoundPage />
  }

  // Old /shop/<id> links (in-app navigation, the shipped app, shares) move to the slug.
  // Keep ?size=…&add=1 and any hash, which the app relies on.
  const canonical = productPath(product)
  if (canonical.split('/').pop() !== id) {
    return <Navigate to={`${canonical}${search}${hash}`} replace />
  }

  const enquireTo = size
    ? `/contact?piece=${product.id}&size=${size}`
    : `/contact?piece=${product.id}`
  const remaining = size && stock ? stock[size] : undefined
  const held = remaining === 0

  function addToBag() {
    if (!product || !size || held) return
    add(product.id, size)
    setJustAdded(true)
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: productLineName(product),
            sku: product.id,
            image: [product.image, ...product.gallery.map((item) => item.src)]
              .filter((src, index, all) => all.indexOf(src) === index)
              .map((src) => (src.startsWith('http') ? src : `${SITE_URL}${src}`)),
            description: product.description,
            color: product.colour,
            alternateName: [`Men's jubbah in ${product.colour}`, `Jubbah for men in ${product.colour}`, `Thobe-style jubbah in ${product.colour}`, `Jubba in ${product.colour}`],
            category: "Apparel & Accessories > Clothing > Men's Jubbah",
            audience: { '@type': 'PeopleAudience', suggestedGender: 'male', suggestedMinAge: 16 },
            material: product.composition,
            brand: { '@type': 'Brand', name: site.fullName },
            offers: {
              '@type': 'Offer',
              url: `${SITE_URL}${productPath(product)}`,
              priceCurrency: 'GBP',
              price: (product.pricePence / 100).toFixed(2),
              // In stock while any size has pieces left; otherwise out of stock until the next run.
              availability:
                stock && Object.values(stock).some((quantity) => quantity > 0)
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
              ...offerPolicies(),
            },
          }),
        }}
      />
      <PieceHero
        ref={heroRef}
        colour={product.colour}
        image={
          product.gallery[0] ?? {
            src: product.image,
            alt: product.imageAlt,
            objectPosition: product.objectPosition,
          }
        }
        onLook={() => setLooking(0)}
        name={product.proof ? undefined : productLineName(product)}
        price={product.proof ? undefined : product.price}
      />
      <section className="bg-ivory text-ink">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(22rem,27rem)] lg:items-start xl:grid-cols-[minmax(16rem,1fr)_minmax(0,38rem)_minmax(16rem,1fr)]">
          <div className="order-3 border-t border-rule px-6 py-12 md:px-12 lg:col-span-2 lg:row-start-2 xl:order-1 xl:col-span-1 xl:col-start-1 xl:row-start-1 xl:border-t-0 xl:sticky xl:top-28 xl:max-h-[calc(100svh-7rem)] xl:overflow-y-auto xl:py-16 xl:pr-10 xl:pl-16">
            <Reveal>
              <div className="hidden xl:block">
                <PieceHeading product={product} level={product.proof ? 'h1' : 'h2'} />
              </div>
              <ul className="space-y-3 max-xl:mt-0 xl:mt-10">
                {product.details.map((line) => (
                  <li
                    key={line}
                    className="max-w-sm text-[14px] font-light leading-relaxed text-ink-soft"
                  >
                    {line}
                  </li>
                ))}
              </ul>
              <Body className="mt-8 hidden xl:block">{product.description}</Body>
            </Reveal>
          </div>

          <div className="order-1 px-6 py-12 max-lg:pt-10 md:px-12 lg:order-2 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-28 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto lg:py-10 lg:pl-10 lg:pr-12 xl:order-3 xl:col-start-3 xl:sticky xl:top-28 xl:max-h-[calc(100svh-7rem)] xl:overflow-y-auto xl:py-16 xl:pr-16 xl:pl-10">
            <Reveal>
              <div className="mb-10 xl:hidden">
                <PieceHeading product={product} level={product.proof ? 'h1' : 'h2'} />
              </div>
              <p className="font-display text-4xl font-light">{product.price}</p>
              <LocalPrice pence={product.pricePence} className="mt-1 block text-[13px] font-light" />
              <p className="mt-3 text-[14px] font-light text-ink-soft">
                {product.colour} · {product.cloth}
              </p>
              {/* lg–xl: the description goes under the button (below), so sizes clear the pinned CTA. */}
              <Body className="mt-6 lg:hidden">{product.description}</Body>

              <div className="mt-10" ref={buyRef}>
                {clerkEnabled ? (
                  <HouseSizePrefill chosen={size} onSize={chooseSize} />
                ) : null}
                {variants.length > 1 ? (
                  <div className="mb-8">
                    <p className="text-[11px] uppercase tracking-[0.22em] text-stone">Colour</p>
                    <div className="mt-4 flex items-center gap-4">
                      {variants.map((variant) => (
                        <Link
                          key={variant.id}
                          to={productPath(variant)}
                          aria-label={variant.colour}
                          aria-current={variant.id === product.id ? 'true' : undefined}
                          className={cn(
                            // No opacity on the others: at 70% the black swatch read as grey.
                            'block h-7 w-7 border transition-shadow relative before:absolute before:-inset-2 before:content-[""]',
                            variant.id === product.id
                              ? 'border-ink ring-1 ring-ink ring-offset-2 ring-offset-ivory'
                              : 'border-rule hover:border-ink',
                          )}
                          style={{ backgroundColor: variant.swatch ?? clothSwatch[variant.colour] }}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-[13px] font-light text-stone">{product.colour}</p>
                  </div>
                ) : null}
                <div className="flex items-baseline justify-between gap-4 max-w-[20rem]">
                  <p className="text-[11px] uppercase tracking-[0.22em] text-stone">Size</p>
                  {product.proof ? null : (
                    <button
                      type="button"
                      className="relative text-[11px] uppercase tracking-[0.22em] underline underline-offset-4 transition-opacity hover:opacity-70 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']"
                      aria-expanded={finding}
                      onClick={() => setFinding((value) => !value)}
                    >
                      Find my size
                    </button>
                  )}
                </div>
                {finding ? (
                  <FitFinder
                    className="mt-4 max-w-[24rem]"
                    onChoose={chooseSize}
                    onClose={() => setFinding(false)}
                  />
                ) : null}
                <div className="mt-4 grid max-w-[20rem] grid-cols-5 gap-px bg-rule">
                  {thobeSizes.map((value) => {
                    const sizeHeld = stock?.[value] === 0
                    return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={size === value}
                          onClick={() => chooseSize(value)}
                          className={cn(
                            'flex aspect-square items-center justify-center text-[12px] tracking-[0.08em] transition-colors duration-300',
                            size === value ? 'bg-ink text-ivory' : 'bg-ivory hover:bg-ivory-deep',
                            sizeHeld && size !== value && 'opacity-35',
                          )}
                        >
                        {value}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-3 text-[13px] font-light text-stone">
                  {size && remaining !== undefined ? remainingCopy(remaining) : product.leadTime}
                </p>
                {measure ? (
                  <dl
                    key={measure.size}
                    className="fade-in mt-4 grid max-w-[20rem] grid-cols-3 border-t border-rule pt-3 text-[12px] font-light"
                    aria-live="polite"
                  >
                    {(['chest', 'length', 'shoulder'] as const).map((key) => (
                      <div key={key}>
                        <dt className="text-[10px] uppercase tracking-[0.22em] text-stone">{key}</dt>
                        <dd className="mt-1 tabular-nums text-ink">{measure[key]} cm</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>

              {held && size ? (
                <div className="mt-10 space-y-10">
                  <WaitForm
                    key={`${product.id}-${size}`}
                    productId={product.id}
                    size={size}
                    piece={productLineName(product)}
                  />
                </div>
              ) : (
                // On lg+ this column is its own scroll box capped at the viewport, and the
                // hero + colour + size rows push the button below its fold on laptop
                // heights. Pin it to the bottom of that box so it is always in reach.
                <div className="mt-10 lg:sticky lg:bottom-0 lg:z-10 lg:-mb-4 lg:bg-ivory lg:pt-4 lg:pb-4">
                  <Button
                    variant="solid"
                    className="w-full justify-center"
                    disabled={!size}
                    onClick={addToBag}
                  >
                    {justAdded ? 'Added ✓' : size ? 'Add to bag' : 'Choose a size'}
                  </Button>
                </div>
              )}

              <Body className="mt-8 hidden lg:block xl:hidden">{product.description}</Body>

              {product.proof ? (
                <p className="mt-8 border-t border-rule pt-6 text-[13px] font-light leading-relaxed text-stone">
                  One pound to open the live till. Choose any size. Refund the charge from
                  Stripe once the reservation is written.
                </p>
              ) : (
                <div className="mt-8 space-y-4 border-t border-rule pt-6">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between text-[11px] uppercase tracking-[0.22em]"
                    aria-expanded={guideOpen}
                    onClick={() => setGuideOpen((value) => !value)}
                  >
                    Size guide
                    <span aria-hidden="true">{guideOpen ? '−' : '+'}</span>
                  </button>
                  {guideOpen ? (
                    <SizeGuide className="pb-4" compact chosen={size} onChoose={chooseSize} />
                  ) : null}
                  <EidLine className="border-t border-rule pt-4" />
                  <ul className="space-y-2 border-t border-rule pt-4 text-[13px] font-light leading-relaxed text-stone">
                    <li>{deliveryLine}</li>
                    <li>{madeToOrderLine}</li>
                    <li>{packingNote}</li>
                  </ul>
                  <p className="text-[13px] font-light leading-relaxed text-stone">
                    {returnsShort}{' '}
                    <Link to="/returns" className="underline underline-offset-4">
                      Read the returns policy
                    </Link>
                    .
                  </p>
                  <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
                    <TextLink to={enquireTo}>Ask a question</TextLink>
                    <ShareLink title={share.title} text={share.description} path={share.path} />
                  </div>
                </div>
              )}
            </Reveal>
          </div>

          {product.gallery.length > 1 ? (
            <div className="order-2 lg:order-1 lg:col-start-1 lg:row-start-1 xl:order-2 xl:col-start-2">
              {product.gallery.slice(1).map((image, index) => (
                <ProductPlate
                  key={`${image.src}-${index + 1}`}
                  image={image}
                  colour={product.colour}
                  onLook={() => setLooking(index + 1)}
                />
              ))}
            </div>
          ) : (
            <div className="order-2 hidden lg:order-1 lg:col-start-1 lg:row-start-1 lg:block xl:order-2 xl:col-start-2">
              <ProductPlate
                image={
                  product.gallery[0] ?? {
                    src: product.image,
                    alt: product.imageAlt,
                    objectPosition: product.objectPosition,
                  }
                }
                colour={product.colour}
                first
                onLook={() => setLooking(0)}
              />
            </div>
          )}
        </div>
      </section>

      {product.proof ? null : (
        <>
          <Section>
            <Container>
              <div className="grid gap-16 lg:grid-cols-12">
                <Reveal className="lg:col-span-4">
                  <Eyebrow>The cuff</Eyebrow>
                  <Display className="mt-4 text-4xl md:text-5xl">The woven mark.</Display>
                  <WovenLabel size="lg" colour={product.colour} className="mt-10" />
                  <p className="mt-8 max-w-sm text-[15px] font-light leading-relaxed text-ink-soft">
                    The square mark is woven, not printed — the interlocking KK on a small
                    tab — and set at the cuff by hand after the last press. Size is
                    a separate tab. Care sits at the side seam.
                  </p>
                </Reveal>
                <Reveal delay={80} className="lg:col-span-7 lg:col-start-6">
                  <Eyebrow>The making</Eyebrow>
                  <Display className="mt-4 text-4xl md:text-5xl">
                    How this {product.cut === 'Jubbah' ? 'garment' : 'thobe'} is held.
                  </Display>
                  <p className="mt-8 max-w-md text-[15px] font-light leading-relaxed text-ink-soft">
                    {product.composition}
                  </p>
                  <Eyebrow className="mt-14">Sizes 52–60</Eyebrow>
                  <Display className="mt-4 text-4xl">The house block.</Display>
                  <SizeGuide className="mt-8" chosen={size} onChoose={chooseSize} />
                </Reveal>
              </div>
            </Container>
          </Section>

          <Section>
            <Container>
              <HowToMeasure />
            </Container>
          </Section>

          <HowItArrives />

          <NightMotto quiet />
        </>
      )}

      {product.proof ? null : (
      <Section>
        <Container>
          <Rule className="mb-16" />
          <Reveal className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <Eyebrow>The line</Eyebrow>
              <Display className="mt-3 text-4xl md:text-5xl">
                {product.cut === 'Jubbah' ? 'The other colours' : 'The other thobes'}
              </Display>
            </div>
            <TextLink to={product.cut === 'Jubbah' ? '/shop' : '/collection'}>
              {product.cut === 'Jubbah' ? 'All of the shop' : 'All of the collection'}
            </TextLink>
          </Reveal>
          <ProductGrid products={related} numbered={false} />
        </Container>
      </Section>
      )}

      <div
        className={cn(
          'shell-lift fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-ivory/95 px-5 py-3 text-ink backdrop-blur-[2px] transition-transform duration-500 lg:hidden',
          showBar && !open && looking === null ? 'translate-y-0' : 'translate-y-full',
        )}
        aria-hidden={!showBar}
      >
        <div className="flex items-center gap-4">
          <p className="font-display text-2xl font-light">{product.price}</p>
          {held ? (
            <Button
              variant="solid"
              className="flex-1 justify-center"
              href="#wait-letter"
            >
              Write if this size returns
            </Button>
          ) : (
            <Button
              variant="solid"
              className="flex-1 justify-center"
              disabled={!size}
              onClick={() => {
                if (size) addToBag()
                else buyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}
            >
              {justAdded ? 'Added ✓' : size ? 'Add to bag' : 'Choose a size'}
            </Button>
          )}
        </div>
      </div>
      {looking !== null ? (
        <ClothZoom
          src={product.gallery[looking]?.src ?? product.image}
          alt={product.gallery[looking]?.alt ?? product.imageAlt}
          objectPosition={product.gallery[looking]?.objectPosition ?? product.objectPosition}
          onClose={() => setLooking(null)}
        />
      ) : null}
    </>
  )
}

/** The hero carries the h1 when it names the piece; this repeat is then an h2. */
function PieceHeading({ product, level }: { product: Product; level: 'h1' | 'h2' }) {
  return (
    <>
      <p className="text-[11px] uppercase tracking-[0.22em] text-stone">
        <Link
          to={product.cut === 'Jubbah' ? '/shop' : '/collection'}
          className="transition-opacity hover:opacity-70"
        >
          {product.cut === 'Jubbah' ? 'The Shop' : 'The Collection'}
        </Link>
        <span aria-hidden="true"> · </span>
        {product.colour}
      </p>
      <Display as={level} className="mt-6 text-4xl md:text-5xl">
        {productLineName(product)}
      </Display>
    </>
  )
}
