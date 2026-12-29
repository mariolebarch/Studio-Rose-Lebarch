import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { business } from "../../data/business";
import { TERMS_OF_USE_VERSION, LEGAL_LAST_UPDATED } from "../../data/legal";

export function TermsOfUse() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-cream-100 pt-28 pb-20">
        <div className="mx-auto max-w-2xl px-6 sm:px-8 prose-sm">
          <span className="text-xs font-semibold tracking-widest uppercase text-rose-600">Documento legal</span>
          <h1 className="mt-2 font-display text-3xl text-rose-900">Termos de Uso</h1>
          <p className="mt-1 text-xs text-ink-500">
            Versão {TERMS_OF_USE_VERSION} — última atualização em {LEGAL_LAST_UPDATED}.
          </p>

          <div className="mt-8 space-y-6 text-sm text-ink-700 leading-relaxed">
            <p>
              Estes termos regulam o uso do site de agendamento do <strong>{business.brand}</strong>. Ao criar
              uma conta ou agendar um horário, você concorda com as condições abaixo.
            </p>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">1. O que é o site</h2>
              <p>
                O site permite consultar horários disponíveis, agendar serviços de estética de unhas e
                acompanhar seus próprios agendamentos. Não é uma loja virtual: os serviços são prestados
                presencialmente, no endereço do salão.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">2. Cadastro e conta</h2>
              <p>
                Para agendar, é necessário criar uma conta com e-mail e senha (ou login com Google) e manter
                seus dados de contato atualizados, para que possamos confirmar e lembrar seus horários. Você
                é responsável por manter sua senha em sigilo.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">3. Cancelamento</h2>
              <p>
                Agendamentos podem ser cancelados a qualquer momento pela própria cliente, em{" "}
                <em>Minha conta → Meus agendamentos</em>, sem taxa ou prazo mínimo de antecedência
                estabelecido no momento. Pedimos, como cortesia, que o cancelamento seja feito com a maior
                antecedência possível, para liberar o horário para outras clientes.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">4. Faltas (no-show)</h2>
              <p>
                Não há, no momento, cobrança ou penalidade formal em caso de falta sem aviso prévio. O salão
                se reserva o direito de, em casos de faltas repetidas, entrar em contato para alinhar
                expectativas antes de aceitar novos agendamentos.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">5. Pagamento</h2>
              <p>
                O pagamento pode ser feito de duas formas: online, no momento do agendamento (processado pela
                InfinitePay), ou presencialmente no salão (Pix, cartão ou dinheiro), conforme combinado com a
                profissional.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">6. Alterações nestes termos</h2>
              <p>
                Podemos atualizar estes termos para refletir mudanças no funcionamento do salão ou exigências
                legais. A versão vigente é sempre a publicada nesta página, com a data da última atualização
                indicada no topo.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">7. Contato</h2>
              <p>
                Dúvidas sobre estes termos podem ser enviadas para{" "}
                <a href={`mailto:${business.legalEmail}`} className="text-rose-600 underline">
                  {business.legalEmail}
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
