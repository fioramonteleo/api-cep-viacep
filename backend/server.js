require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const pool = require('./banco');

const app = express();
const PORTA = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ALTERADO: a lista de colunas agora inclui o endereço
const COLUNAS = 'id, nome, email, nascimento, cep, logradouro, cidade, uf';

function idValido(id) {
  return Number.isInteger(id) && id > 0;
}

function dadosValidos(corpo) {
  const nome = String(corpo?.nome ?? '').trim();
  const email = String(corpo?.email ?? '').trim();
  const nascimento = String(corpo?.nascimento ?? '').trim();
  return nome !== '' && email !== '' && nascimento !== '';
}

// NOVO: converte texto vazio em null (o banco guarda NULL, não "")
function textoOuNulo(valor) {
  const texto = String(valor ?? '').trim();
  return texto === '' ? null : texto;
}

// NOVO: lê os campos de endereço do corpo da requisição
function lerEndereco(corpo) {
  const cep = textoOuNulo(corpo.cep);
  const uf = textoOuNulo(corpo.uf);

  return {
    cep: cep === null ? null : cep.replace(/\D/g, ''), // só dígitos
    logradouro: textoOuNulo(corpo.logradouro),
    cidade: textoOuNulo(corpo.cidade),
    uf: uf === null ? null : uf.toUpperCase(),
  };
}

// NOVO: o backend valida de novo, mesmo que o frontend já tenha validado
function enderecoValido({ cep, uf }) {
  const cepOk = cep === null || /^\d{8}$/.test(cep);
  const ufOk = uf === null || /^[A-Z]{2}$/.test(uf);
  return cepOk && ufOk;
}

function tratarErro(res, erro) {
  console.error(erro);
  if (erro.code === '23505') {
    return res.status(409).json({ erro: 'E-mail já cadastrado' });
  }
  return res.status(500).json({ erro: 'Erro interno no servidor' });
}

// NOVO (Aula 7): envia notificação para o grupo/chat no Telegram usando token secreto no backend
async function notificarTelegram(mensagem) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return;
  }

  try {
    const resposta = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: mensagem,
      }),
    });

    if (!resposta.ok) {
      const detalhe = await resposta.text();
      console.error(`Falha ao enviar mensagem ao Telegram (${resposta.status}):`, detalhe);
    }
  } catch (erro) {
    console.error('Erro ao conectar com a API do Telegram:', erro.message);
  }
}

// READ — GET /pacientes
app.get('/pacientes', async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT ${COLUNAS} FROM pacientes ORDER BY id`
    );
    res.json(resultado.rows);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// CREATE — POST /pacientes (ALTERADO)
app.post('/pacientes', async (req, res) => {
  if (!dadosValidos(req.body)) {
    return res.status(400).json({ erro: 'Nome, e-mail e nascimento são obrigatórios' });
  }

  const { nome, email, nascimento } = req.body;
  const endereco = lerEndereco(req.body);

  if (!enderecoValido(endereco)) {
    return res.status(400).json({ erro: 'CEP deve ter 8 dígitos e UF deve ter 2 letras' });
  }

  try {
    const resultado = await pool.query(
      `INSERT INTO pacientes (nome, email, nascimento, cep, logradouro, cidade, uf)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUNAS}`,
      [nome, email, nascimento, endereco.cep, endereco.logradouro, endereco.cidade, endereco.uf]
    );

    const paciente = resultado.rows[0];
    const local = paciente.cidade
      ? `${paciente.cidade}${paciente.uf ? '/' + paciente.uf : ''}`
      : 'Sem endereço';

    notificarTelegram(`🩺 Novo paciente cadastrado:\nNome: ${paciente.nome}\nE-mail: ${paciente.email}\nLocal: ${local}`);

    res.status(201).json(paciente);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// UPDATE — PUT /pacientes/:id (ALTERADO)
app.put('/pacientes/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    return res.status(400).json({ erro: 'ID inválido' });
  }

  if (!dadosValidos(req.body)) {
    return res.status(400).json({ erro: 'Nome, e-mail e nascimento são obrigatórios' });
  }

  const { nome, email, nascimento } = req.body;
  const endereco = lerEndereco(req.body);

  if (!enderecoValido(endereco)) {
    return res.status(400).json({ erro: 'CEP deve ter 8 dígitos e UF deve ter 2 letras' });
  }

  try {
    const resultado = await pool.query(
      `UPDATE pacientes
          SET nome = $1, email = $2, nascimento = $3,
              cep = $4, logradouro = $5, cidade = $6, uf = $7
        WHERE id = $8
        RETURNING ${COLUNAS}`,
      [nome, email, nascimento, endereco.cep, endereco.logradouro, endereco.cidade, endereco.uf, id]
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }

    const paciente = resultado.rows[0];
    notificarTelegram(`✏️ Paciente atualizado:\nNome: ${paciente.nome}\nE-mail: ${paciente.email}`);

    res.json(paciente);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// DELETE — DELETE /pacientes/:id
app.delete('/pacientes/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    return res.status(400).json({ erro: 'ID inválido' });
  }

  try {
    const resultado = await pool.query(
      'DELETE FROM pacientes WHERE id = $1 RETURNING id',
      [id]
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }

    res.status(204).send();
  } catch (erro) {
    tratarErro(res, erro);
  }
});

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
