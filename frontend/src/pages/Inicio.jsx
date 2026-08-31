import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { api } from "../services/api";

const novoAvisoInicial = {
  titulo: "",
  mensagem: "",
  tipo: "informacao",
  fixado: false,
};

const estilosTipo = {
  informacao: { label: "Informação", icon: "i", className: "info" },
  atencao: { label: "Atenção", icon: "!", className: "warning" },
  importante: { label: "Importante", icon: "!", className: "important" },
};

export default function Inicio() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dataAtual, setDataAtual] = useState("");
  const [horaAtual, setHoraAtual] = useState("");
  const [avisos, setAvisos] = useState([]);
  const [ultimaAtualizacaoTaxas, setUltimaAtualizacaoTaxas] = useState(null);
  const [carregandoFeed, setCarregandoFeed] = useState(true);
  const [erroFeed, setErroFeed] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [novoAviso, setNovoAviso] = useState(novoAvisoInicial);
  const [salvandoAviso, setSalvandoAviso] = useState(false);

  const carregarFeed = useCallback(async (mostrarCarregamento = false) => {
    if (mostrarCarregamento) setCarregandoFeed(true);
    setErroFeed("");

    const [statusTaxas, comunicados] = await Promise.allSettled([
      api.get("/config/taxas-campanha/status"),
      api.get("/inicio/avisos"),
    ]);

    if (statusTaxas.status === "fulfilled") {
      setUltimaAtualizacaoTaxas(statusTaxas.value?.data?.updatedAtUtc || null);
    }

    if (comunicados.status === "fulfilled") {
      setAvisos(Array.isArray(comunicados.value?.data) ? comunicados.value.data : []);
    }

    if (statusTaxas.status === "rejected" || comunicados.status === "rejected") {
      setErroFeed("Algumas informações do feed não puderam ser atualizadas agora.");
    }

    setCarregandoFeed(false);
  }, []);

  useEffect(() => {
    const atualizarDataHora = () => {
      const agora = new Date();
      setDataAtual(
        agora.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      );
      setHoraAtual(
        agora.toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };

    atualizarDataHora();
    const relogio = setInterval(atualizarDataHora, 30000);
    return () => clearInterval(relogio);
  }, []);

  useEffect(() => {
    carregarFeed(true);
    const atualizacao = setInterval(() => carregarFeed(false), 60000);
    return () => clearInterval(atualizacao);
  }, [carregarFeed]);

  const getSaudacao = () => {
    const hora = new Date().getHours();
    if (hora < 12) return "Bom dia";
    if (hora < 18) return "Boa tarde";
    return "Boa noite";
  };

  const nomeUsuario = user?.nomeCompleto || user?.nome || user?.username || user?.usuario || "Usuário";
  const primeiroNome = nomeUsuario.split(" ")[0];

  const formatarDataHora = (valor) => {
    if (!valor) return "Data de atualização indisponível";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return "Data de atualização indisponível";

    return data.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const publicarAviso = async (event) => {
    event.preventDefault();
    if (!novoAviso.titulo.trim() || !novoAviso.mensagem.trim()) return;

    try {
      setSalvandoAviso(true);
      await api.post("/inicio/avisos", {
        titulo: novoAviso.titulo.trim(),
        mensagem: novoAviso.mensagem.trim(),
        tipo: novoAviso.tipo,
        fixado: novoAviso.fixado,
      });
      setNovoAviso(novoAvisoInicial);
      setMostrarFormulario(false);
      await carregarFeed(false);
    } catch (error) {
      window.alert(error?.response?.data?.message || "Não foi possível publicar o aviso.");
    } finally {
      setSalvandoAviso(false);
    }
  };

  const excluirAviso = async (id) => {
    if (!window.confirm("Deseja realmente excluir este aviso?")) return;

    try {
      await api.delete(`/inicio/avisos/${id}`);
      setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id));
    } catch {
      window.alert("Não foi possível excluir o aviso.");
    }
  };

  const atalhos = [
    ...(user?.permiteSimuladorTaxa || user?.admin
      ? [{ titulo: "Simulador de Taxa", descricao: "Crédito", rota: "/credito-simulador-taxa", icon: "%" }]
      : []),
    { titulo: "Checklist de Cadastro", descricao: "Crédito", rota: "/credito-checklist-cadastro", icon: "✓" },
    { titulo: "Recoopera", descricao: "Renegociação", rota: "/renegociacao", icon: "↻" },
    ...(user?.admin
      ? [{ titulo: "Taxas Recoopera", descricao: "Administração", rota: "/admin-recoopera-taxas", icon: "⚙" }]
      : []),
  ];

  return (
    <div className="coop-home">
      <style>{`
        .coop-home {
          max-width: 1400px;
          margin: 0 auto;
          padding: 24px;
          color: var(--color-text-main);
        }
        .coop-home * { box-sizing: border-box; }
        .home-hero {
          position: relative;
          overflow: hidden;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 28px;
          padding: 34px 36px;
          margin-bottom: 24px;
          border-radius: 22px;
          color: #fff;
          background: linear-gradient(125deg, #005e59 0%, #008c80 54%, #00ae9d 100%);
          box-shadow: 0 16px 38px rgba(0, 94, 89, .18);
        }
        .home-hero::after {
          content: "";
          position: absolute;
          width: 330px;
          height: 330px;
          right: -90px;
          top: -170px;
          border-radius: 50%;
          background: rgba(255,255,255,.09);
        }
        .home-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: .09em;
          text-transform: uppercase;
          opacity: .86;
        }
        .home-live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #b8f2e6;
          box-shadow: 0 0 0 5px rgba(184,242,230,.13);
        }
        .home-hero h1 {
          margin: 0 0 8px;
          font-size: clamp(27px, 3vw, 38px);
          line-height: 1.08;
          letter-spacing: -.02em;
        }
        .home-hero p {
          max-width: 710px;
          margin: 0;
          font-size: 15px;
          line-height: 1.65;
          opacity: .9;
        }
        .home-clock {
          position: relative;
          z-index: 1;
          min-width: 235px;
          padding-left: 24px;
          border-left: 1px solid rgba(255,255,255,.22);
          text-align: right;
        }
        .home-clock strong { display: block; font-size: 30px; line-height: 1; margin-bottom: 7px; }
        .home-clock span { font-size: 12px; line-height: 1.4; opacity: .82; text-transform: capitalize; }
        .home-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.75fr) minmax(290px, .85fr);
          gap: 24px;
          align-items: start;
        }
        .home-card {
          background: var(--color-bg-card);
          border: 1px solid var(--color-border-card);
          border-radius: 18px;
          box-shadow: 0 5px 18px rgba(20, 39, 37, .035);
        }
        .feed-card { padding: 26px; }
        .home-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 22px;
        }
        .home-section-head h2, .side-title { margin: 0; font-size: 19px; letter-spacing: -.01em; }
        .home-section-subtitle { margin: 5px 0 0; color: var(--color-text-muted); font-size: 13px; }
        .home-primary-btn, .home-secondary-btn, .home-danger-btn {
          border: 0;
          border-radius: 10px;
          padding: 10px 14px;
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .15s ease, opacity .15s ease, border-color .15s ease;
        }
        .home-primary-btn { color: #fff; background: #008c80; }
        .home-primary-btn:hover, .home-secondary-btn:hover { transform: translateY(-1px); }
        .home-primary-btn:disabled { opacity: .55; cursor: wait; transform: none; }
        .home-secondary-btn {
          color: var(--color-text-main);
          background: var(--color-bg-input);
          border: 1px solid var(--color-border-input);
        }
        .home-danger-btn {
          padding: 6px 9px;
          color: #b42318;
          background: rgba(180,35,24,.08);
        }
        .notice-form {
          display: grid;
          gap: 12px;
          padding: 18px;
          margin: -4px 0 20px;
          border-radius: 14px;
          background: var(--color-bg-input);
          border: 1px solid var(--color-border-input);
        }
        .notice-form-row { display: grid; grid-template-columns: 1fr 180px; gap: 12px; }
        .notice-form input, .notice-form textarea, .notice-form select {
          width: 100%;
          border: 1px solid var(--color-border-input);
          border-radius: 10px;
          background: var(--color-bg-card);
          color: var(--color-text-main);
          padding: 11px 12px;
          font: inherit;
          outline: none;
        }
        .notice-form textarea { min-height: 96px; resize: vertical; }
        .notice-form input:focus, .notice-form textarea:focus, .notice-form select:focus { border-color: #008c80; }
        .notice-form-actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .notice-pin { display: flex; align-items: center; gap: 8px; color: var(--color-text-muted); font-size: 13px; }
        .notice-pin input { width: auto; }
        .feed-list { position: relative; display: grid; gap: 14px; }
        .feed-item {
          position: relative;
          display: grid;
          grid-template-columns: 42px minmax(0,1fr);
          gap: 14px;
          padding: 17px 18px;
          border: 1px solid var(--color-border-card);
          border-radius: 14px;
          background: var(--color-bg-card);
        }
        .feed-item.system { border-color: rgba(0,140,128,.28); background: rgba(0,140,128,.045); }
        .feed-item.warning { border-color: rgba(217,119,6,.28); background: rgba(217,119,6,.045); }
        .feed-item.important { border-color: rgba(185,28,28,.26); background: rgba(185,28,28,.04); }
        .feed-icon {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          display: grid;
          place-items: center;
          font-weight: 800;
          color: #006b63;
          background: rgba(0,140,128,.12);
        }
        .warning .feed-icon { color: #a15c00; background: rgba(217,119,6,.12); }
        .important .feed-icon { color: #a61b1b; background: rgba(185,28,28,.11); }
        .feed-top { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
        .feed-title { margin: 1px 0 5px; font-size: 15px; font-weight: 750; line-height: 1.35; }
        .feed-text { margin: 0; color: var(--color-text-muted); font-size: 13px; line-height: 1.58; white-space: pre-wrap; }
        .feed-meta { display: flex; flex-wrap: wrap; gap: 8px 12px; margin-top: 10px; font-size: 11px; color: var(--color-text-muted); }
        .feed-badge {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          padding: 4px 8px;
          margin-bottom: 5px;
          border-radius: 999px;
          color: #00766d;
          background: rgba(0,140,128,.1);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .04em;
          text-transform: uppercase;
        }
        .feed-empty, .feed-error { padding: 14px; border-radius: 12px; font-size: 13px; color: var(--color-text-muted); background: var(--color-bg-input); }
        .feed-error { margin-bottom: 14px; color: #9a6700; }
        .home-sidebar { display: grid; gap: 18px; }
        .side-card { padding: 22px; }
        .side-title { margin-bottom: 16px; }
        .session-user {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-bottom: 16px;
          margin-bottom: 14px;
          border-bottom: 1px solid var(--color-border-card);
        }
        .session-avatar {
          width: 44px;
          height: 44px;
          flex: 0 0 44px;
          display: grid;
          place-items: center;
          border-radius: 14px;
          color: #fff;
          background: linear-gradient(135deg, #006b63, #00ae9d);
          font-weight: 800;
          font-size: 16px;
        }
        .session-user strong { display: block; font-size: 14px; }
        .session-user small { display: block; margin-top: 3px; color: var(--color-text-muted); font-size: 11px; }
        .session-line { display: flex; justify-content: space-between; gap: 16px; padding: 7px 0; font-size: 12px; }
        .session-line span:first-child { color: var(--color-text-muted); }
        .session-line span:last-child { text-align: right; font-weight: 650; }
        .quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .quick-link {
          min-height: 91px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 13px;
          text-align: left;
          border: 1px solid var(--color-border-card);
          border-radius: 12px;
          background: var(--color-bg-input);
          color: var(--color-text-main);
          cursor: pointer;
          transition: transform .15s ease, border-color .15s ease;
        }
        .quick-link:hover { transform: translateY(-2px); border-color: rgba(0,140,128,.42); }
        .quick-icon { font-size: 17px; font-weight: 800; color: #008c80; }
        .quick-link strong { display: block; margin-top: 10px; font-size: 12px; }
        .quick-link small { display: block; margin-top: 2px; font-size: 10px; color: var(--color-text-muted); }
        .about-copy { margin: 0; color: var(--color-text-muted); font-size: 13px; line-height: 1.68; }
        .about-pill-row { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 15px; }
        .about-pill { padding: 6px 8px; border-radius: 999px; font-size: 10px; font-weight: 750; color: #00766d; background: rgba(0,140,128,.09); }
        .home-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 18px;
          margin-top: 24px;
          padding: 19px 22px;
          border-top: 1px solid var(--color-border-card);
          color: var(--color-text-muted);
          font-size: 11px;
        }
        .home-footer strong { color: var(--color-text-main); font-size: 12px; }
        @media (max-width: 980px) {
          .home-layout { grid-template-columns: 1fr; }
          .home-hero { align-items: flex-start; }
        }
        @media (max-width: 680px) {
          .coop-home { padding: 14px; }
          .home-hero { flex-direction: column; padding: 26px 22px; border-radius: 18px; }
          .home-clock { width: 100%; min-width: 0; padding: 15px 0 0; border-left: 0; border-top: 1px solid rgba(255,255,255,.2); text-align: left; }
          .feed-card, .side-card { padding: 18px; }
          .home-section-head { align-items: flex-start; }
          .notice-form-row, .quick-grid { grid-template-columns: 1fr; }
          .feed-item { grid-template-columns: 36px minmax(0,1fr); padding: 14px; }
          .feed-icon { width: 36px; height: 36px; border-radius: 10px; }
          .home-footer { align-items: flex-start; flex-direction: column; }
        }
      `}</style>

      <section className="home-hero">
        <div>
          <div className="home-eyebrow"><span className="home-live-dot" /> Central CoopSystem</div>
          <h1>{getSaudacao()}, {primeiroNome}.</h1>
          <p>
            Informações importantes, atualizações dos módulos e comunicados da cooperativa reunidos em um só lugar.
          </p>
        </div>
        <div className="home-clock">
          <strong>{horaAtual}</strong>
          <span>{dataAtual}</span>
        </div>
      </section>

      <div className="home-layout">
        <main className="home-card feed-card">
          <div className="home-section-head">
            <div>
              <h2>Atualizações e avisos</h2>
              <p className="home-section-subtitle">Acompanhe o que mudou e os comunicados publicados no CoopSystem.</p>
            </div>
            {user?.admin && (
              <button className="home-primary-btn" type="button" onClick={() => setMostrarFormulario((valor) => !valor)}>
                {mostrarFormulario ? "Fechar" : "+ Novo aviso"}
              </button>
            )}
          </div>

          {mostrarFormulario && user?.admin && (
            <form className="notice-form" onSubmit={publicarAviso}>
              <div className="notice-form-row">
                <input
                  value={novoAviso.titulo}
                  maxLength={120}
                  placeholder="Título do aviso"
                  onChange={(e) => setNovoAviso((atual) => ({ ...atual, titulo: e.target.value }))}
                  required
                />
                <select
                  value={novoAviso.tipo}
                  onChange={(e) => setNovoAviso((atual) => ({ ...atual, tipo: e.target.value }))}
                >
                  <option value="informacao">Informação</option>
                  <option value="atencao">Atenção</option>
                  <option value="importante">Importante</option>
                </select>
              </div>
              <textarea
                value={novoAviso.mensagem}
                maxLength={1200}
                placeholder="Escreva o comunicado que será exibido para os usuários..."
                onChange={(e) => setNovoAviso((atual) => ({ ...atual, mensagem: e.target.value }))}
                required
              />
              <div className="notice-form-actions">
                <label className="notice-pin">
                  <input
                    type="checkbox"
                    checked={novoAviso.fixado}
                    onChange={(e) => setNovoAviso((atual) => ({ ...atual, fixado: e.target.checked }))}
                  />
                  Fixar no topo dos avisos
                </label>
                <button className="home-primary-btn" disabled={salvandoAviso} type="submit">
                  {salvandoAviso ? "Publicando..." : "Publicar aviso"}
                </button>
              </div>
            </form>
          )}

          {erroFeed && <div className="feed-error">{erroFeed}</div>}

          <div className="feed-list">
            <article className="feed-item system">
              <div className="feed-icon">%</div>
              <div>
                <span className="feed-badge">Recoopera</span>
                <div className="feed-title">Taxas de negociação do Recoopera atualizadas</div>
                <p className="feed-text">
                  A matriz utilizada nas negociações está disponível com os valores mais recentes cadastrados no sistema.
                </p>
                <div className="feed-meta">
                  <span>Última atualização: {formatarDataHora(ultimaAtualizacaoTaxas)}</span>
                  {user?.admin && <span>As próximas alterações aparecerão aqui automaticamente.</span>}
                </div>
              </div>
            </article>

            {carregandoFeed && avisos.length === 0 ? (
              <div className="feed-empty">Carregando comunicados...</div>
            ) : avisos.length === 0 ? (
              <div className="feed-empty">Nenhum comunicado publicado no momento.</div>
            ) : (
              avisos.map((aviso) => {
                const estilo = estilosTipo[aviso.tipo] || estilosTipo.informacao;
                return (
                  <article key={aviso.id} className={`feed-item ${estilo.className}`}>
                    <div className="feed-icon">{estilo.icon}</div>
                    <div>
                      <div className="feed-top">
                        <div>
                          <span className="feed-badge">{aviso.fixado ? "Fixado · " : ""}{estilo.label}</span>
                          <div className="feed-title">{aviso.titulo}</div>
                        </div>
                        {user?.admin && (
                          <button className="home-danger-btn" type="button" onClick={() => excluirAviso(aviso.id)} title="Excluir aviso">
                            Excluir
                          </button>
                        )}
                      </div>
                      <p className="feed-text">{aviso.mensagem}</p>
                      <div className="feed-meta">
                        <span>{formatarDataHora(aviso.criadoEmUtc)}</span>
                        <span>Publicado por {aviso.criadoPor || "Administração"}</span>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </main>

        <aside className="home-sidebar">
          <section className="home-card side-card">
            <h2 className="side-title">Sessão atual</h2>
            <div className="session-user">
              <div className="session-avatar">{primeiroNome.slice(0, 1).toUpperCase()}</div>
              <div>
                <strong>{nomeUsuario}</strong>
                <small>{user?.username || user?.usuario || "Usuário autenticado"}</small>
              </div>
            </div>
            <div className="session-line"><span>Perfil</span><span>{user?.admin ? "Administrador" : "Usuário"}</span></div>
            {user?.setor && <div className="session-line"><span>Setor</span><span>{user.setor}</span></div>}
            <div className="session-line"><span>Status</span><span>● Sessão ativa</span></div>
          </section>

          <section className="home-card side-card">
            <h2 className="side-title">Acesso rápido</h2>
            <div className="quick-grid">
              {atalhos.map((atalho) => (
                <button key={atalho.rota} type="button" className="quick-link" onClick={() => navigate(atalho.rota)}>
                  <span className="quick-icon">{atalho.icon}</span>
                  <span>
                    <strong>{atalho.titulo}</strong>
                    <small>{atalho.descricao}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="home-card side-card">
            <h2 className="side-title">Sobre o CoopSystem</h2>
            <p className="about-copy">
              O CoopSystem é uma plataforma desenvolvida sob medida para o Sicoob Credipinho. Sua evolução acompanha os processos, necessidades e o modelo de negócio da cooperativa, adaptando a tecnologia à realidade operacional — e não o contrário.
            </p>
            <p className="about-copy" style={{ marginTop: 10 }}>
              Novos fluxos, módulos e ferramentas podem ser incorporados conforme a cooperativa evolui, mantendo o sistema próximo de quem realmente o utiliza.
            </p>
            <div className="about-pill-row">
              <span className="about-pill">Sob medida</span>
              <span className="about-pill">Modular</span>
              <span className="about-pill">Evolução contínua</span>
            </div>
          </section>
        </aside>
      </div>

      <footer className="home-footer">
        <div>
          <strong>CoopSystem · Sicoob Credipinho</strong><br />
          Tecnologia que se adapta à realidade da cooperativa.
        </div>
        <div>Desenvolvido por <strong>Max Willian da Silva Pires</strong></div>
      </footer>
    </div>
  );
}
