const URL_API =
  window.location.protocol === 'file:' ||
  ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
    window.location.port !== '3000')
    ? 'http://localhost:3000/pacientes'
    : '/pacientes';
const URL_VIACEP = 'https://viacep.com.br/ws';

const form = document.getElementById('form-paciente');
const campoId = document.getElementById('id');
const campoNome = document.getElementById('nome');
const campoEmail = document.getElementById('email');
const campoNascimento = document.getElementById('nascimento');
const btnSalvar = document.getElementById('btn-salvar');
const btnCancelar = document.getElementById('btn-cancelar');
const tabelaPacientes = document.getElementById('tabela-pacientes');
const mensagemErro = document.getElementById('mensagem-erro');

// NOVO: referências aos campos de endereço
const campoCep = document.getElementById('cep');
const campoLogradouro = document.getElementById('logradouro');
const campoCidade = document.getElementById('cidade');
const campoUf = document.getElementById('uf');
const cepAjuda = document.getElementById('cep-ajuda');

function mostrarErro(texto) {
  mensagemErro.textContent = texto;
  mensagemErro.classList.remove('d-none');
}

function esconderErro() {
  mensagemErro.textContent = '';
  mensagemErro.classList.add('d-none');
}

function formatarData(dataIso) {
  if (!dataIso) return '—';
  const [ano, mes, dia] = String(dataIso).slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

// NOVO: texto da coluna "Cidade/UF" (pacientes antigos não têm endereço)
function formatarCidadeUf(paciente) {
  if (!paciente.cidade) {
    return '—';
  }
  return paciente.uf ? `${paciente.cidade}/${paciente.uf}` : paciente.cidade;
}

function criarCelula(texto) {
  const td = document.createElement('td');
  td.textContent = texto;
  return td;
}

// NOVO: consulta o ViaCEP e preenche o formulário
async function buscarEndereco(cep) {
  cepAjuda.textContent = 'Buscando endereço...';

  try {
    const resposta = await fetch(`${URL_VIACEP}/${cep}/json/`);

    if (!resposta.ok) {
      throw new Error(`Erro HTTP: ${resposta.status}`);
    }

    const dados = await resposta.json();

    // CEP com formato válido, porém inexistente: a API responde com
    // sucesso HTTP, mas inclui o campo "erro" no JSON.
    if (dados.erro) {
      cepAjuda.textContent = 'CEP não encontrado. Preencha o endereço manualmente.';
      return;
    }

    campoLogradouro.value = dados.logradouro;
    campoCidade.value = dados.localidade; // no ViaCEP, a cidade chama "localidade"
    campoUf.value = dados.uf;
    cepAjuda.textContent = 'Endereço preenchido automaticamente.';
  } catch (erro) {
    console.error(erro);
    cepAjuda.textContent = 'Não foi possível consultar o CEP agora. Preencha manualmente.';
  }
}

// NOVO: ao digitar, mantém só números e busca quando chegar a 8 dígitos
campoCep.addEventListener('input', () => {
  campoCep.value = campoCep.value.replace(/\D/g, '').slice(0, 8);

  if (campoCep.value.length === 8) {
    buscarEndereco(campoCep.value);
  } else {
    cepAjuda.textContent = '';
  }
});

function renderizarTabela(pacientes) {
  tabelaPacientes.innerHTML = '';

  for (const paciente of pacientes) {
    const linha = document.createElement('tr');
    linha.appendChild(criarCelula(paciente.nome));
    linha.appendChild(criarCelula(paciente.email));
    linha.appendChild(criarCelula(formatarData(paciente.nascimento)));
    linha.appendChild(criarCelula(formatarCidadeUf(paciente)));

    const celulaAcoes = document.createElement('td');
    celulaAcoes.className = 'd-flex gap-2';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-sm btn-outline-primary';
    btnEditar.textContent = 'Editar';
    btnEditar.addEventListener('click', () => iniciarEdicao(paciente));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-sm btn-outline-danger';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => excluirPaciente(paciente.id));

    celulaAcoes.appendChild(btnEditar);
    celulaAcoes.appendChild(btnExcluir);
    linha.appendChild(celulaAcoes);

    tabelaPacientes.appendChild(linha);
  }
}

async function carregarPacientes() {
  try {
    esconderErro();
    const resposta = await fetch(URL_API);
    if (!resposta.ok) {
      throw new Error(`Erro ao carregar pacientes: ${resposta.status}`);
    }
    const pacientes = await resposta.json();
    renderizarTabela(pacientes);
  } catch (erro) {
    console.error(erro);
    mostrarErro('Não foi possível carregar a lista de pacientes.');
  }
}

function iniciarEdicao(paciente) {
  campoId.value = paciente.id;
  campoNome.value = paciente.nome;
  campoEmail.value = paciente.email;
  campoNascimento.value = String(paciente.nascimento).slice(0, 10);
  campoCep.value = paciente.cep ?? '';
  campoLogradouro.value = paciente.logradouro ?? '';
  campoCidade.value = paciente.cidade ?? '';
  campoUf.value = paciente.uf ?? '';
  cepAjuda.textContent = '';

  btnSalvar.textContent = 'Atualizar';
  btnCancelar.classList.remove('d-none');
  esconderErro();
}

function limparFormulario() {
  form.reset();
  campoId.value = '';
  cepAjuda.textContent = '';
  btnSalvar.textContent = 'Salvar';
  btnCancelar.classList.add('d-none');
  esconderErro();
}

async function excluirPaciente(id) {
  try {
    esconderErro();
    const resposta = await fetch(`${URL_API}/${id}`, { method: 'DELETE' });
    if (!resposta.ok) {
      throw new Error(`Erro ao excluir paciente: ${resposta.status}`);
    }
    await carregarPacientes();
  } catch (erro) {
    console.error(erro);
    mostrarErro('Não foi possível excluir o paciente.');
  }
}

btnCancelar.addEventListener('click', limparFormulario);

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderErro();

  const dados = {
    nome: campoNome.value,
    email: campoEmail.value,
    nascimento: campoNascimento.value,
    cep: campoCep.value,
    logradouro: campoLogradouro.value,
    cidade: campoCidade.value,
    uf: campoUf.value,
  };

  const id = campoId.value;
  const metodo = id ? 'PUT' : 'POST';
  const url = id ? `${URL_API}/${id}` : URL_API;

  try {
    const resposta = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });

    if (!resposta.ok) {
      const corpo = await resposta.json().catch(() => ({}));
      throw new Error(corpo.erro || `Erro HTTP: ${resposta.status}`);
    }

    limparFormulario();
    await carregarPacientes();
  } catch (erro) {
    console.error(erro);
    mostrarErro(erro.message || 'Não foi possível salvar o paciente.');
  }
});

carregarPacientes();
