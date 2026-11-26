# Cadastro de Pacientes — Aula 6 (ViaCEP)

Projeto completo da Aula 6 (Integração com a API pública ViaCEP, evolução de schema PostgreSQL com `ALTER TABLE` e validação em duas camadas).

## Estrutura

```
API CEP/
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── banco.js
│   ├── server.js
│   └── scripts/
│       ├── schema.sql
│       ├── 002-adicionar-endereco.sql
│       └── criar-tabela.js
└── frontend/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

## Como executar

1. **Instalar dependências do backend:**
   ```bash
   cd backend
   npm install
   ```

2. **Configurar o banco PostgreSQL / Supabase:**
   - Copie `backend/.env.example` para `backend/.env` e preencha `DATABASE_URL`.
   - Execute os scripts de banco em ordem:
     ```bash
     npm run db:setup
     ```

3. **Iniciar o servidor:**
   ```bash
   npm start
   ```

4. **Acessar a aplicação:**
   - Abra `http://localhost:3000` no navegador (ou abra `frontend/index.html` com Live Server).
