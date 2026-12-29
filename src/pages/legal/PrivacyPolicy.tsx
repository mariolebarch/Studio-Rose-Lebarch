import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { business } from "../../data/business";
import { PRIVACY_POLICY_VERSION, LEGAL_LAST_UPDATED } from "../../data/legal";

export function PrivacyPolicy() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-cream-100 pt-28 pb-20">
        <div className="mx-auto max-w-2xl px-6 sm:px-8 prose-sm">
          <span className="text-xs font-semibold tracking-widest uppercase text-rose-600">Documento legal</span>
          <h1 className="mt-2 font-display text-3xl text-rose-900">Política de Privacidade</h1>
          <p className="mt-1 text-xs text-ink-500">
            Versão {PRIVACY_POLICY_VERSION} — última atualização em {LEGAL_LAST_UPDATED}.
          </p>

          <div className="mt-8 space-y-6 text-sm text-ink-700 leading-relaxed">
            <p>
              Esta política explica como o <strong>{business.brand}</strong> ({business.cnpj}, MEI) coleta,
              usa e protege os dados pessoais de quem agenda horários e cria conta neste site, em conformidade
              com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).
            </p>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">1. Quais dados coletamos</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>Nome completo</li>
                <li>Número de WhatsApp</li>
                <li>E-mail (usado para login e contato)</li>
                <li>Histórico de agendamentos (datas, serviços escolhidos, valores)</li>
                <li>Dados técnicos de acesso (endereço IP, data/hora), usados apenas para segurança</li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">2. Para que usamos esses dados</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>Agendar, confirmar e lembrar você dos seus horários</li>
                <li>Entrar em contato pelo WhatsApp sobre o agendamento</li>
                <li>Processar pagamentos (quando feitos online)</li>
                <li>Manter o histórico de atendimento do salão</li>
                <li>Cumprir obrigações legais e fiscais do negócio</li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">3. Com quem compartilhamos</h2>
              <p>
                Não vendemos nem compartilhamos seus dados com terceiros para fins de marketing. Usamos os
                seguintes prestadores de serviço, que têm acesso aos dados estritamente para operar o site
                em nosso nome (chamados de "operadores" pela LGPD):
              </p>
              <ul className="list-disc pl-5 space-y-1 mt-2">
                <li><strong>Supabase</strong> — hospedagem do banco de dados e autenticação de login.</li>
                <li><strong>InfinitePay</strong> — processamento de pagamentos online, quando usados.</li>
                <li><strong>Cloudflare / GitHub Pages</strong> — hospedagem do site e proteção contra bots.</li>
                <li><strong>Resend</strong> — envio de e-mails automáticos de segurança (ex.: aviso de login bloqueado).</li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">4. Por quanto tempo guardamos</h2>
              <p>
                Mantemos os dados de agendamento enquanto durar seu relacionamento com o salão e pelo prazo
                adicional exigido para fins fiscais e contábeis. Dados de login/segurança (como tentativas de
                acesso) são mantidos por tempo limitado, apenas para fins de proteção contra fraude.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">5. Segurança</h2>
              <p>
                O site usa controle de acesso por conta (cada profissional só vê seus próprios dados),
                registro de auditoria de alterações, proteção contra robôs automatizados, bloqueio após
                tentativas de login incorretas e, opcionalmente, verificação em duas etapas para a equipe.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">6. Seus direitos</h2>
              <p>Como titular dos dados, você pode, a qualquer momento:</p>
              <ul className="list-disc pl-5 space-y-1 mt-2">
                <li>Consultar e corrigir seus dados em <em>Minha conta → Meu perfil</em>.</li>
                <li>Solicitar a exclusão da sua conta pela mesma página.</li>
                <li>
                  Pedir mais informações, uma cópia dos seus dados, ou tirar dúvidas, pelo e-mail{" "}
                  <a href={`mailto:${business.legalEmail}`} className="text-rose-600 underline">
                    {business.legalEmail}
                  </a>.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">7. Cookies e armazenamento local</h2>
              <p>
                Usamos apenas armazenamento técnico essencial (manter você logada, lembrar preferências de
                exibição) e um cookie de verificação anti-robô (Cloudflare Turnstile). Não usamos cookies de
                rastreamento ou publicidade.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg text-rose-800 mb-2">8. Responsável e contato</h2>
              <p>
                {business.brand} — {business.cnpj} (MEI)
                <br />
                {business.address.full}
                <br />
                E-mail para assuntos de privacidade:{" "}
                <a href={`mailto:${business.legalEmail}`} className="text-rose-600 underline">
                  {business.legalEmail}
                </a>
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
