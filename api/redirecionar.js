import jwt from 'jsonwebtoken';

// 1. SIMULAÇÃO DO BANCO DE DADOS
// Na versão final, você fará um "SELECT * FROM notificacoes WHERE codigo = ?"
const bancoDeDadosMock = {
  'sbt-rwy-valido': {
    cnpj: '11222333000199',
    notificacao_id: 'OMISSAO_2026_08',
    // Simulando que foi gerado hoje
    data_criacao: new Date().toISOString() 
  },
   'mno-pqd-valido': {
    cnpj: '11222333000333',
    notificacao_id: 'OMISSAO_2026_07',
    // Simulando que foi gerado hoje
    data_criacao: new Date().toISOString() 
  },
  'abc-123-expirado': {
    cnpj: '99888777000166',
    notificacao_id: 'DEBITO_2025_12',
    // Simulando que foi gerado há 3 dias
    data_criacao: new Date(Date.now() - (3 * 24 * 60 * 60 * 1000)).toISOString() 
  }
};

// Chave secreta (na Vercel, você colocará isso nas Environment Variables)
const SECRET_KEY = process.env.JWT_SECRET || 'minha_chave_super_secreta_teste';

// URL do seu Portal360 de teste
const URL_PORTAL360 = 'https://360.anapolis.go.gov.br/dashboard/economia/itbi/auditoria';

// 2. FUNÇÃO PRINCIPAL (Executada quando o link é acessado)
export default function handler(req, res) {
  // Captura o código da URL (ex: ?codigo=sbt-rwy-valido)
  const { codigo } = req.query;

  if (!codigo) {
    return res.status(400).send('Erro: Código não informado na URL. ');
  }

  // Busca no "banco de dados"
  const registro = bancoDeDadosMock[codigo];

  if (!registro) {
    return res.status(404).send('Acesso Negado: Código inválido ou não encontrado.');
  }

  // 3. REGRA DE NEGÓCIO: VALIDAÇÃO DAS 24 HORAS (Opção A)
  // Calcula quantas horas se passaram desde a criação no ISSNET
  const dataCriacao = new Date(registro.data_criacao);
  const agora = new Date();
  const horasPassadas = (agora - dataCriacao) / (1000 * 60 * 60);

  if (horasPassadas > 24) {
    return res.status(403).send(`
      <h1>Link Expirado</h1>
      <p>O prazo de 24 horas para acessar esta notificação já passou.</p>
      <p>Por favor, gere uma nova guia no sistema ISSNET.</p>
    `);
  }

  // 4. GERAÇÃO DO TOKEN
  // Se passou na validação, montamos o Payload seguro
  const payload = {
    cnpj: registro.cnpj,
    notificacao_id: registro.notificacao_id,
    origem: 'API_INTERMEDIARIA_ISSNET'
  };

  // Cria o JWT com validade estrita de 24h
  const token = jwt.sign(payload, SECRET_KEY, { expiresIn: '24h' });

  // 5. REDIRECIONAMENTO (Injetando o token)
  const urlFinal = `${URL_PORTAL360}?token=${token}`;
  
  // Status 302 significa "Found / Redirect". O navegador vai direto para o Portal360.
  res.redirect(302, urlFinal);
}