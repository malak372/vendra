import { motion } from "motion/react";

const scenes = [
  {
    number: "01",
    eyebrow: "DISCOVER",
    title: "Find something that feels made for you.",
    text: "Move through trusted stores, new arrivals and products picked for your style.",
    image: "/images/headPhone.png",
    accent: "Curated discovery",
    icon: "bi-search",
  },

  {
    number: "02",
    eyebrow: "CHOOSE",
    title: "Compare. Decide. Make it yours.",
    text: "One marketplace gives you the freedom to compare products and choose with confidence.",
    image: "/images/whtcheswoman.png",
    accent: "Your choice",
    icon: "bi-heart",
  },

  {
    number: "03",
    eyebrow: "CHECKOUT",
    title: "One cart. One smooth checkout.",
    text: "Products from different stores come together in one simple and secure shopping experience.",
    image: "/images/choo.png",
    accent: "Simple checkout",
    icon: "bi-bag-check",
  },

  {
    number: "04",
    eyebrow: "TRACK",
    title: "From the store to your door.",
    text: "Follow your order from confirmation to delivery and always know what happens next.",
    image: "/images/headPhone.png",
    accent: "Track every step",
    icon: "bi-truck",
  },
];


function CinematicJourney() {

  return (

    <section className="cinematic-journey">

      {/* BACKGROUND */}

      <div className="cinematic-bg">

        <motion.div
          className="cinematic-orb cinematic-orb-one"
          animate={{
            x: [0, 90, 0],
            y: [0, -60, 0],
          }}
          transition={{
            duration: 12,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        <motion.div
          className="cinematic-orb cinematic-orb-two"
          animate={{
            x: [0, -70, 0],
            y: [0, 50, 0],
          }}
          transition={{
            duration: 15,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

      </div>


      {/* INTRO */}

      <div className="container cinematic-intro">

        <motion.span
          className="cinematic-kicker"
          initial={{
            opacity: 0,
            y: 20,
          }}
          whileInView={{
            opacity: 1,
            y: 0,
          }}
          viewport={{
            once: true,
            amount: 0.5,
          }}
        >
          THE VENDRA EXPERIENCE
        </motion.span>


        <motion.h2
          initial={{
            opacity: 0,
            y: 35,
          }}
          whileInView={{
            opacity: 1,
            y: 0,
          }}
          viewport={{
            once: true,
            amount: 0.4,
          }}
          transition={{
            duration: 0.7,
          }}
        >
          Your shopping journey,
          <span> reimagined.</span>
        </motion.h2>


        <motion.p
          initial={{
            opacity: 0,
            y: 25,
          }}
          whileInView={{
            opacity: 1,
            y: 0,
          }}
          viewport={{
            once: true,
          }}
          transition={{
            delay: 0.1,
          }}
        >
          From the first discovery to the moment your order reaches
          your door — every step feels simple, connected and premium.
        </motion.p>

      </div>


      {/* SCENES */}

      <div className="cinematic-scenes">

        {scenes.map((scene, index) => (

          <motion.article
            className="cinematic-scene"
            key={scene.number}

            initial={{
              opacity: 0,
              y: 80,
            }}

            whileInView={{
              opacity: 1,
              y: 0,
            }}

            viewport={{
              amount: 0.35,
            }}

            transition={{
              duration: 0.8,
              ease: [0.22, 1, 0.36, 1],
            }}
          >

            <div className="container">

              <div
                className={
                  `cinematic-scene-grid ${
                    index % 2 !== 0
                      ? "cinematic-reverse"
                      : ""
                  }`
                }
              >


                {/* TEXT */}

                <div className="cinematic-copy">

                  <span className="cinematic-number">
                    {scene.number}
                  </span>


                  <span className="cinematic-eyebrow">
                    {scene.eyebrow}
                  </span>


                  <h3>
                    {scene.title}
                  </h3>


                  <p>
                    {scene.text}
                  </p>


                  <div className="cinematic-feature">

                    <span>
                      <i className={`bi ${scene.icon}`}></i>
                    </span>

                    {scene.accent}

                  </div>

                </div>



                {/* VISUAL */}

                <motion.div
                  className="cinematic-visual"

                  whileHover={{
                    rotateX: -3,
                    rotateY: 4,
                    scale: 1.015,
                  }}

                  transition={{
                    type: "spring",
                    stiffness: 140,
                    damping: 16,
                  }}
                >

                  <div className="cinematic-glow"></div>


                  <motion.img
                    src={scene.image}
                    alt={scene.title}

                    animate={{
                      y: [
                        0,
                        -14,
                        0,
                      ],
                    }}

                    transition={{
                      duration: 4.5 + index,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />


                  <motion.div
                    className="cinematic-floating-card"

                    animate={{
                      y: [
                        0,
                        9,
                        0,
                      ],
                    }}

                    transition={{
                      duration: 3.5,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >

                    <i className={`bi ${scene.icon}`}></i>

                    <div>
                      <small>
                        VENDRA
                      </small>

                      <strong>
                        {scene.accent}
                      </strong>
                    </div>

                  </motion.div>


                  <span className="cinematic-ring ring-one"></span>

                  <span className="cinematic-ring ring-two"></span>

                </motion.div>


              </div>

            </div>

          </motion.article>

        ))}

      </div>


      {/* END CTA */}

      <div className="container">

        <motion.div
          className="cinematic-final"

          initial={{
            opacity: 0,
            scale: 0.94,
          }}

          whileInView={{
            opacity: 1,
            scale: 1,
          }}

          viewport={{
            once: true,
            amount: 0.4,
          }}
        >

          <span>
            READY WHEN YOU ARE
          </span>

          <h2>
            Find it.
            <br />
            Love it.
            <br />

            <em>
              Make it yours.
            </em>
          </h2>


          <a
            href="/products"
            className="cinematic-cta"
          >
            Start shopping

            <i className="bi bi-arrow-up-right"></i>
          </a>

        </motion.div>

      </div>

    </section>

  );

}


export default CinematicJourney;