import { ArrowDown, ArrowRight, Check } from 'lucide-react';

import { envConfigs } from '@/config';
import { TREND_HUB_PARENT } from '@/config/trends';
import { Footer } from '@/blocks/footer';
import { GenjutsuGenerator } from '@/blocks/genjutsu-generator';
import { Header } from '@/blocks/header';
import { PageBreadcrumbs } from '@/blocks/page-breadcrumbs';
import { RelatedTrends } from '@/blocks/related-trends';
import {
  MEI_MEI_PATH,
  meiMeiCaptions,
  meiMeiFaq,
  meiMeiMedia,
  meiMeiPhotoTips,
  meiMeiSources,
  meiMeiSteps,
} from '@/content/snow-leopard-mei-mei';

import '@/styles/dime-dime-baby-ai.css';
import '@/styles/snow-leopard-mei-mei.css';

export function SnowLeopardMeiMei() {
  return (
    <>
      <Header />
      <main className="dime-page mei-page" lang="en">
        <section className="dime-hero" aria-labelledby="mei-title">
          <div>
            <PageBreadcrumbs
              parents={[TREND_HUB_PARENT]}
              currentPage="Snow Leopard Mei Mei"
              className="mb-6"
            />
            <p className="dime-eyebrow">A little paw. A very clear request.</p>
            <h1 id="mei-title">
              Snow Leopard Mei&nbsp;Mei<span>Make the paws-at-you moment.</span>
            </h1>
            <p className="dime-intro">
              <span className="dime-long">
                Give your cat or dog the starring role in the Snowmei-style
                meadow clip. One pet photo, a prepared paw-to-camera reference,
                and a 10-second video of your own.
              </span>
              <span className="dime-short">
                Your pet photo. A meadow. One paw reaching toward the camera.
              </span>
            </p>
            <div className="dime-actions">
              <a href="#mei-studio" className="dime-button">
                Make my pet video <ArrowRight size={18} aria-hidden />
              </a>
              <a href="#mei-meaning" className="dime-text-link">
                What is Snowmei? <ArrowDown size={15} aria-hidden />
              </a>
            </div>
            <ul className="dime-facts">
              {['One pet photo', '10-second reference', 'Paid generation'].map(
                (text) => (
                  <li key={text}>
                    <Check size={14} aria-hidden />
                    {text}
                  </li>
                )
              )}
            </ul>
          </div>
          <figure className="mei-stage">
            <video
              src={meiMeiMedia.clip}
              poster={meiMeiMedia.poster}
              controls
              playsInline
              preload="none"
              aria-label="Snowmei meadow and raised-paw reference"
            />
            <figcaption>
              <span>THE MEADOW TAKE</span>
              <span>10 seconds · Silent · 16:9</span>
            </figcaption>
            <p className="mei-credit">
              Trend reference via <a href={meiMeiSources.examples}>videosi</a>.
              This is the source scene, before your pet replaces the animal.
            </p>
          </figure>
        </section>

        <section
          id="mei-studio"
          className="dime-studio"
          aria-labelledby="mei-studio-title"
        >
          <div className="dime-section-head dime-studio-head">
            <h2 id="mei-studio-title">Your pet’s turn to ask.</h2>
            <p>
              The meadow reference is ready. Add a clear photo of one cat or
              dog.
            </p>
          </div>
          <GenjutsuGenerator theme="meimei" returnPath={MEI_MEI_PATH} />
          <p className="mei-editor-note">
            The prepared clip is a silent 10-second excerpt from the{' '}
            <a href={meiMeiSources.examples}>published trend reference</a>. Side
            padding keeps the whole scene in frame. Your photo guides the pet’s
            identity and fur; results can vary.
          </p>
        </section>

        <section
          id="mei-how"
          className="dime-section"
          aria-labelledby="mei-how-title"
        >
          <div className="dime-section-head">
            <p className="dime-kicker">From photo to paw</p>
            <h2 id="mei-how-title">How to make a Snow Leopard Mei Mei video</h2>
          </div>
          <ol className="dime-grid3">
            {meiMeiSteps.map((step, i) => (
              <li className="dime-card" key={step.title}>
                <span className="dime-step-number">0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="mei-meaning"
          className="dime-about"
          aria-labelledby="mei-meaning-title"
        >
          <div className="dime-section dime-about-grid">
            <div>
              <p className="dime-kicker">The face behind the paw</p>
              <h2 id="mei-meaning-title">
                What does “snow leopard mei mei” mean?
              </h2>
              <p className="dime-about-line">
                A snow leopard, a cat’s face, and a request for your attention.
              </p>
            </div>
            <div className="dime-prose">
              <p>
                Snow Leopard Mei Mei is also called Snowmei or the “paws at you”
                meme. The edited animal looks toward the viewer with a raised
                paw. Paired with a request, that gesture becomes a playful nudge
                to join a game, reply or spend time together. The asterisks
                around the phrase mark an imagined action.{' '}
                <a href={meiMeiSources.history}>Meme history ↗</a>
              </p>
              <p>
                Mei Mei is a domestic cat known online as Tole Tole Cat. Himmel
                is the snow leopard in the source photograph. Keeping those
                names separate helps explain why a real zoo photo and a very
                different cat face appear in the same story.{' '}
                <a href={meiMeiSources.cat}>About Mei Mei Cat ↗</a>
              </p>
              <p>
                The moving versions add another layer: a paw approaches the
                lens, petals drift or a real pet reenacts the pose. The meadow
                clip here is a reference for that motion. Your generated version
                uses your pet’s identity, with the scene’s timing as its guide.
              </p>
            </div>
          </div>
        </section>

        <section
          className="dime-section mei-origin"
          aria-labelledby="mei-origin-title"
        >
          <div className="dime-section-head">
            <p className="dime-kicker">Photo → edit → video</p>
            <h2 id="mei-origin-title">Where did the Snowmei meme start?</h2>
          </div>
          <ol className="mei-timeline">
            <li>
              <span>May 2024</span>
              <div>
                <h3>The snow leopard photograph</h3>
                <p>
                  Know Your Meme traces the base image to @black03_white03’s May
                  25 photograph of Himmel at Ishikawa Zoo in Japan.{' '}
                  <a href={meiMeiSources.originalPhoto}>
                    Photographer’s post ↗
                  </a>
                </p>
              </div>
            </li>
            <li>
              <span>October 2026</span>
              <div>
                <h3>The cat-face edit spreads</h3>
                <p>
                  The archive documents an early shared example on October 23.
                  That records circulation, not a verified claim that the person
                  sharing it invented every version.{' '}
                  <a href={meiMeiSources.history}>Documented timeline ↗</a>
                </p>
              </div>
            </li>
            <li>
              <span>The remix</span>
              <div>
                <h3>One image, several techniques</h3>
                <p>
                  The explainer describes the face change as potentially
                  AI-assisted or a Photoshop edit. We do not treat one method as
                  settled. The generator on this page creates a new AI video; it
                  is separate from the original photo and edit.{' '}
                  <a href={meiMeiSources.explainer}>
                    Editing-method explanation ↗
                  </a>
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section
          className="dime-section mei-example"
          aria-labelledby="mei-example-title"
        >
          <figure>
            <video
              src={meiMeiMedia.example}
              poster={meiMeiMedia.examplePoster}
              controls
              playsInline
              preload="none"
              aria-label="A real cat beside the Snowmei picture, followed by a meme edit"
            />
            <figcaption>
              Published example via <a href={meiMeiSources.examples}>videosi</a>{' '}
              · 15 seconds · Context only
            </figcaption>
          </figure>
          <div className="dime-prose">
            <p className="dime-kicker">Watch the difference</p>
            <h2 id="mei-example-title">
              The cat and the meme are two different things.
            </h2>
            <p>
              This example moves from a real cat beside a printed picture to a
              cat-face edit on the snow leopard. It makes the remix easier to
              understand: a recognizable pet identity is combined with a
              different body, setting or gesture.
            </p>
            <p>
              It is an external trend example, not a result produced by{' '}
              {envConfigs.app_name} and not an extra template in the selector.
              The ready-to-use template above follows the meadow approach and
              paw gesture.
            </p>
            <a className="dime-text-link" href="#mei-studio">
              Use the meadow reference <ArrowRight size={16} aria-hidden />
            </a>
          </div>
        </section>

        <section className="dime-section" aria-labelledby="mei-photo-title">
          <div className="dime-section-head">
            <p className="dime-kicker">Before you upload</p>
            <h2 id="mei-photo-title">
              A recognizable pet starts with a readable photo.
            </h2>
          </div>
          <div className="dime-grid3">
            {meiMeiPhotoTips.map(({ title, body }) => (
              <article className="dime-card" key={title}>
                <Check size={19} aria-hidden />
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
          <p className="mei-editor-note">
            Want a different scene for your pet? Try the{' '}
            <a href="/hit-the-road-dude-ai">
              Hit the Road Dude AI pickup reference
            </a>
            . For upload formats and preparation, see the{' '}
            <a href="/guides/how-to-use-genjutsu-ai">
              photo and video upload guide
            </a>
            .
          </p>
        </section>

        <section
          className="dime-section mei-captions"
          aria-labelledby="mei-caption-title"
        >
          <div className="dime-section-head">
            <p className="dime-kicker">Add the request after the render</p>
            <h2 id="mei-caption-title">
              Small captions for a very insistent paw.
            </h2>
            <p>
              Our caption ideas to adapt. Put the words above or below the face,
              leaving the paw visible.
            </p>
          </div>
          <ul>
            {meiMeiCaptions.map((caption) => (
              <li key={caption}>{caption}</li>
            ))}
          </ul>
          <p className="mei-editor-note">
            Watch the full result before posting: check the pet’s eye color,
            fur, paw pads and contact with the lens. Add audio you can use and
            label the clip as AI where your platform requires it.
          </p>
        </section>

        <section
          className="dime-section dime-faq"
          aria-labelledby="mei-faq-title"
        >
          <div className="dime-section-head">
            <h2 id="mei-faq-title">Snow Leopard Mei Mei questions</h2>
          </div>
          <div className="dime-faq-list">
            {meiMeiFaq.map(({ q, a, source }) => (
              <details key={q}>
                <summary>
                  {q}
                  <span aria-hidden>+</span>
                </summary>
                <p>
                  {a}
                  {source && (
                    <>
                      {' '}
                      <a href={source}>Read the source ↗</a>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
        </section>
        <aside className="dime-section mei-source-note">
          <p>
            Sources checked November 16, 2026. Independent guide and pet-video
            tool by {envConfigs.app_name}; not affiliated with Mei Mei’s owner,
            the photographer or Ishikawa Zoo.
          </p>
          <p>
            <a href={meiMeiSources.history}>Meme archive</a> ·{' '}
            <a href={meiMeiSources.explainer}>Origin explainer</a> ·{' '}
            <a href={meiMeiSources.examples}>Video example source</a>
          </p>
        </aside>
        <RelatedTrends currentSlug="snow-leopard-mei-mei" />
      </main>
      <Footer />
    </>
  );
}
