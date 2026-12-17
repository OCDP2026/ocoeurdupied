import { createFileRoute, Link } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Phone, RotateCcw, Square } from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/ai-elements/reasoning";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { pageMeta } from "@/lib/site-content";
import logo from "@/assets/logo.png.asset.json";
export const Route = createFileRoute("/discuter-avec-ia")({
  staticData: { sitemap: false },
  head: () =>
    pageMeta(
      "Discuter avec l’IA — Ô Cœur du Pied",
      "Posez vos questions sur les soins, la prise de rendez-vous et les conditions du cabinet Ô Cœur du Pied.", undefined, "/discuter-avec-ia", true
    ),
  component: Assistant,
});
const transport = new DefaultChatTransport({ api: "/api/public/assistant" });
function Assistant() {
  const [input, setInput] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const { messages, sendMessage, status, stop, setMessages, clearError } = useChat({
    transport,
    onError: (e) => setFailure(e.message),
    onFinish: () => ref.current?.focus(),
  });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (!busy) ref.current?.focus();
  }, [busy]);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const ask = (text: string) => {
    if (!text.trim() || busy) return;
    setFailure(null);
    clearError();
    setInput("");
    void sendMessage({ text });
    ref.current?.focus();
  };
  return (
    <main>
      <section className="page-intro assistant-intro">
        <div className="site-width">
          <p className="eyebrow">À votre écoute</p>
          <h1>Discuter avec l’IA</h1>
          <p className="section-description">Vos questions sur les soins et votre rendez-vous.</p>
        </div>
      </section>
      <section className="site-width assistant-layout">
        <aside className="assistant-aside">
          <img src={logo.url} alt="Ô Cœur du Pied" width={64} height={76} loading="lazy" />
          <h2>L’accueil Ô Cœur du Pied</h2>
          <p>
            Une réponse médicale personnalisée nécessite l’avis d’un professionnel. N’envoyez ni
            justificatif ni document médical ici.
          </p>
          <p>Les échanges ne sont pas enregistrés dans votre compte ou votre navigateur.</p>
          <Button asChild variant="medicalOutline">
            <a href="tel:+32476794309">
              <Phone />
              0476 79 43 09
            </a>
          </Button>
          <Link to="/faq" className="help-link">
            Questions fréquentes →
          </Link>
          <Link to="/reglement" className="help-link">
            Règlement du cabinet →
          </Link>
        </aside>
        <div className="assistant-chat">
          <div className="assistant-chat-heading">
            <span>Votre échange</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              title="Effacer l’échange"
              aria-label="Effacer l’échange"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                clearError();
                setFailure(null);
                ref.current?.focus();
              }}
            >
              <RotateCcw />
            </Button>
          </div>
          <Conversation className="assistant-transcript">
            <ConversationContent>
              {messages.length === 0 && (
                <div className="assistant-welcome">
                  <h2>Bonjour, quelle est votre question ?</h2>
                  <p>Soins, rendez-vous, déplacement à domicile…</p>
                  <div className="assistant-suggestions">
                    {[
                      "Comment prendre rendez-vous ?",
                      "Quels soins proposez-vous ?",
                      "Quels sont les frais d’annulation ?",
                    ].map((s) => (
                      <Button key={s} variant="medicalOutline" onClick={() => ask(s)}>
                        {s}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent className={m.role === "user" ? "chat-user" : undefined}>
                    {m.parts.map((p, i) =>
                      p.type === "text" ? (
                        <MessageResponse key={i}>{p.text}</MessageResponse>
                      ) : p.type === "reasoning" ? (
                        <Reasoning key={i} defaultOpen={false}>
                          <ReasoningTrigger>Préparation de la réponse</ReasoningTrigger>
                          <ReasoningContent>{p.text}</ReasoningContent>
                        </Reasoning>
                      ) : null,
                    )}
                  </MessageContent>
                </Message>
              ))}
              {status === "submitted" && <Shimmer>Nous préparons votre réponse…</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton aria-label="Voir les derniers messages" />
          </Conversation>
          {failure && (
            <p className="booking-error" role="alert">
              {failure}
            </p>
          )}
          <PromptInput onSubmit={({ text }) => ask(text)}>
            <PromptInputTextarea
              ref={ref}
              name="message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={4000}
              placeholder="Écrivez votre question…"
              aria-label="Votre question"
              onKeyDown={(e) => {
                if (busy && e.key === "Enter" && !e.shiftKey) e.preventDefault();
              }}
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit
                status={status}
                onStop={stop}
                disabled={!busy && !input.trim()}
                aria-label={busy ? "Arrêter la réponse" : "Envoyer la question"}
                title={busy ? "Arrêter" : "Envoyer"}
              >
                {busy ? <Square /> : <ArrowUp />}
              </PromptInputSubmit>
            </PromptInputFooter>
          </PromptInput>
        </div>
        <p className="assistant-mobile-note booking-hint">
          Ne transmettez pas de document médical ici. Cet échange ne remplace pas un avis médical et
          n’est pas enregistré par le site.
        </p>
      </section>
    </main>
  );
}
