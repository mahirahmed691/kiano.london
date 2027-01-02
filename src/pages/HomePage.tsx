import { EditorialSplit } from '@/components/editorial/EditorialSplit'
import { HouseCreed } from '@/components/editorial/HouseCreed'
import { Hero } from '@/components/editorial/Hero'
import { NightMotto } from '@/components/editorial/NightMotto'
import { StillCaption } from '@/components/editorial/StillCaption'
import { Button, TextLink } from '@/components/ui/Button'
import { Container, Section } from '@/components/ui/Container'
import { Body, Display, Eyebrow, Lead } from '@/components/ui/Heading'
import { Reveal } from '@/components/ui/Reveal'
import { creedSpoken, creedStandard } from '@/data/creed'
import { type InstagramPlate } from '@/data/instagram-plates'
import { jubbahs, productPath } from '@/data/products'
import { site } from '@/data/site'
import { plateCopy, recentShopPlates, stillsHash, thisWeekShopPlate } from '@/lib/instagram-plates'
import { getShareMeta } from '@/lib/share'
import { usePageMeta } from '@/lib/usePageMeta'
import { TrustBar } from '@/components/editorial/TrustBar'
import { ProductCard } from '@/components/product/ProductCard'
import { Img } from '@/components/ui/Img'

export function HomePage() {
  const week = thisWeekShopPlate()
  const previous = recentShopPlates(4)
  const weekPiece = jubbahs.find((piece) => week.id === piece.id || week.id.startsWith(`${piece.id}-`))

  usePageMeta(getShareMeta('/'))

  return (
    <>
      <Hero
        image={week.src}
        imageAlt={week.alt}
        objectPosition={week.objectPosition}
        quiet
        priority
        captionHeading
        kicker="Lookbook · this week"
        title={week.name}
        captionTo={weekPiece ? productPath(weekPiece) : stillsHash(week)}
        captionLabel={weekPiece ? `Shop ${week.name}, ${weekPiece.price}` : `View ${week.name} in the lookbook`}
        captionCta={weekPiece ? `Shop · ${weekPiece.price}` : undefined}
      />

      <TrustBar />

      <Section className="py-16 md:py-24 lg:py-28">
        <Container>
          <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-14">
            <div>
              <Eyebrow>The shop</Eyebrow>
              <Display className="mt-4 text-4xl md:text-5xl">One cut. Three colours.</Display>
            </div>
            <TextLink to="/shop">View the shop</TextLink>
          </Reveal>
          <div className="swipe-row relative max-sm:-mx-6 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-6 max-sm:gap-5 max-sm:overflow-x-auto max-sm:px-6 max-sm:pb-2 max-sm:[scrollbar-width:none] sm:grid sm:grid-cols-2 sm:gap-x-8 sm:gap-y-14 lg:grid-cols-3 lg:gap-x-12">
            {jubbahs.map((product, index) => (
              <ProductCard
                className="max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-start"
                key={product.id}
                product={product}
                to={productPath(product)}
                delay={index * 80}
              />
            ))}
          </div>
        </Container>
      </Section>

      <Section className="border-t border-rule py-20 md:py-28 lg:py-32">
        <Container>
          <div className="grid gap-14 lg:grid-cols-12 lg:gap-20">
            <Reveal className="lg:col-span-5">
              <Eyebrow>{creedStandard}</Eyebrow>
              <Display className="mt-6 text-5xl md:text-6xl lg:text-7xl">
                Worn with purpose.
              </Display>
            </Reveal>
            <Reveal delay={120} className="lg:col-span-6 lg:col-start-7 lg:pt-14">
              <Lead>
                One garment, made properly. Cut and sewn by hand in the UAE in small runs,
                now in stock and sent from Manchester within 2 working days.
              </Lead>
              <Body className="mt-8">
                A collarless round neck, a ball-button front, side-seam pockets, a hem to the
                ankle, and more room through the chest. Worn alone, or over a thobe.
              </Body>
              <div className="mt-10 flex flex-wrap items-center gap-8">
                <Button to="/shop">Shop the Urban Emirati</Button>
                <TextLink to="/stills">Explore the lookbook</TextLink>
                <TextLink to="/scent#letters">The scent is coming: join the list</TextLink>
              </div>
            </Reveal>
          </div>
        </Container>
      </Section>

      <Section className="py-20 md:py-28 lg:py-32">
        <Container>
          <Reveal className="mx-auto mb-12 max-w-2xl text-center md:mb-16">
            <Eyebrow>The house</Eyebrow>
            <Display className="mt-5 text-4xl md:text-5xl lg:text-6xl">{creedSpoken}</Display>
          </Reveal>
          <HouseCreed />
        </Container>
      </Section>

      <NightMotto attribution={site.note} compact />

      <section>
        {previous.map((plate, index) => (
          <BookLook key={plate.id} plate={plate} lastWeek={index === 0} />
        ))}
        <figure className="img-zoom relative min-h-[70svh] overflow-hidden bg-night">
          <Img
            src="/images/stitch-pad.jpg"
            sizes="100vw"
            alt="Hand stitching through cloth, close up."
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: 'center 40%' }}
            loading="lazy"
            decoding="async"
          />
          <StillCaption to="/craftsmanship" kicker="Craft & process" title="Closer." label="Read about the making process" />
        </figure>
      </section>

      <Section className="py-20 md:py-28 lg:py-32">
        <Container>
          <EditorialSplit
            image="/images/cutting-room.jpg"
            imageAlt="Paper, shears, and cloth: the work of a thobe."
            objectPosition="center 40%"
            imageOn="right"
          >
            <Eyebrow>How it is made</Eyebrow>
            <Display className="mt-4 text-4xl md:text-5xl">Handmade in the UAE</Display>
            <Body className="mt-6">
              Every Urban Emirati is cut and sewn by hand in our workshop in the UAE, in small runs
              and set sizes. Each piece is in stock and sent within 2 working days.
            </Body>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Button to="/craftsmanship">How it is made</Button>
              <TextLink to="/stills">The stills</TextLink>
              <TextLink to="/story">The story</TextLink>
            </div>
          </EditorialSplit>
        </Container>
      </Section>
    </>
  )
}

function BookLook({ plate, lastWeek }: { plate: InstagramPlate; lastWeek: boolean }) {
  const copy = plateCopy(plate.caption)
  const href = plate.to ?? stillsHash(plate)

  return (
    <figure className="img-zoom relative min-h-[100svh] overflow-hidden bg-night">
      <Img
        src={plate.src}
        sizes="100vw"
        alt={plate.alt}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: plate.objectPosition }}
        loading="lazy"
        decoding="async"
      />
      <StillCaption
        to={href}
        kicker={lastWeek ? 'Lookbook · last week' : plate.place ? `Lookbook · ${plate.place}` : 'Lookbook'}
        title={plate.name}
        label={`View ${plate.name} in the lookbook`}
      >
        {copy.lines[0] ? (
          <p className="mt-2 max-w-md font-light text-ivory/75">{copy.lines[0]}</p>
        ) : null}
      </StillCaption>
    </figure>
  )
}
