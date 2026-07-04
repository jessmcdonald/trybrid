import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dumbbell, Target, Map, BarChart3, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

const features = [
  {
    icon: Dumbbell,
    title: "Track Everything",
    description:
      "Log gym sessions and triathlon training in one place. Weights, sets, reps — plus swim, bike, and run distances.",
  },
  {
    icon: Target,
    title: "Set Goals & Targets",
    description:
      "Define what you're chasing — a new PR, weekly volume targets, or a race finish time. Watch your progress stack up.",
  },
  {
    icon: Map,
    title: "Race-Ready Plans",
    description:
      "Build a training plan for your next race. Compare planned vs actual week by week so you never fall behind.",
  },
  {
    icon: BarChart3,
    title: "Performance Insights",
    description:
      "See trends, spot weaknesses, and celebrate wins. Data-driven decisions for smarter training.",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.5, ease: "easeOut" as const },
  }),
};

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <section className="relative flex min-h-[85vh] flex-col items-center justify-center px-6 text-center overflow-hidden">
        {/* Glow effect */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[120px]" />

        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-4 text-sm font-medium uppercase tracking-[0.3em] text-primary"
        >
          Built for hybrid athletes
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="font-display text-5xl leading-tight sm:text-7xl md:text-8xl max-w-4xl"
        >
          What gets measured
          <br />
          <span className="text-primary">gets managed</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-6 max-w-xl text-lg text-muted-foreground font-body"
        >
          The all-in-one tracker for athletes who lift <em>and</em> race.
          Gym sessions, swim-bike-run — one dashboard, zero guesswork.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="mt-10 flex gap-4"
        >
          <Button
            size="lg"
            className="gap-2 text-base px-8"
            onClick={() => navigate("/auth")}
          >
            Get Started <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="text-base px-8"
            onClick={() =>
              document
                .getElementById("features")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Learn More
          </Button>
        </motion.div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-24 max-w-6xl mx-auto">
        <motion.h2
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-display text-3xl sm:text-4xl text-center mb-16"
        >
          Everything a <span className="text-primary">triathlete</span> needs
        </motion.h2>

        <div className="grid gap-6 sm:grid-cols-2">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              custom={i}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
            >
              <Card className="h-full border-border/50 bg-card/60 backdrop-blur-sm hover:border-primary/30 transition-colors">
                <CardContent className="p-8">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <f.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-display text-2xl mb-2">{f.title}</h3>
                  <p className="text-muted-foreground font-body leading-relaxed">
                    {f.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-24 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl mx-auto"
        >
          <h2 className="font-display text-3xl sm:text-5xl mb-4">
            Stop juggling apps.
            <br />
            <span className="text-primary">Start training smarter.</span>
          </h2>
          <p className="text-muted-foreground mb-8 text-lg font-body">
            Join Trybrid and bring your gym and endurance training under one
            roof.
          </p>
          <Button
            size="lg"
            className="gap-2 text-base px-10"
            onClick={() => navigate("/auth")}
          >
            Create Free Account <ArrowRight className="h-4 w-4" />
          </Button>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} Trybrid. Built for hybrid athletes.
      </footer>
    </div>
  );
};

export default Index;
