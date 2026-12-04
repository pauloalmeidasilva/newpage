# Nova Guia - Boas-vindas

Extensão do Chrome (Manifest V3) que substitui a página de nova guia por um painel com busca integrada, Pomodoro, tarefas persistentes e os próximos 15 dias da Google Agenda.

## Configurar a Google Agenda

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie ou selecione um projeto.
2. Ative a **Google Calendar API** em **APIs e serviços > Biblioteca**.
3. Em **Tela de consentimento OAuth**, configure o aplicativo como teste ou produção.
4. Carregue esta pasta em `chrome://extensions` (veja abaixo) e copie o ID da extensão.
5. Em **Credenciais**, crie um cliente OAuth do tipo **Extensão do Chrome** usando esse ID.
6. Substitua `YOUR_CLIENT_ID.apps.googleusercontent.com` em `manifest.json` pelo client ID criado.

## Carregar a extensão

1. Abra `chrome://extensions`.
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione esta pasta.
5. Abra uma nova guia.

## Recursos

- Buscador preferido salvo localmente.
- Pomodoro personalizável com foco, pausa curta e pausa longa.
- Temporizador persistente que continua com a aba fechada e exibe uma notificação ao terminar.
- Lista de tarefas salva em `chrome.storage.local`.
- Autenticação OAuth2 apenas para leitura da Google Agenda.
- Papel de parede dinâmico, créditos visíveis e troca manual.
- Versículo bíblico diário, selecionado localmente para funcionar offline.
- Interface responsiva e compatível com a política de segurança do Manifest V3.

## Observação

A agenda somente funciona depois que o `client_id` de OAuth for configurado no `manifest.json` e a extensão for recarregada. Se o widget exibir "Configuração OAuth necessária", siga os passos de configuração acima. Os demais recursos não dependem dessa configuração.
