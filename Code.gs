// ============================================================
//  Gmail → Crisp Add-on
//  Envoie l'email ouvert vers Crisp en note interne,
//  puis ouvre la conversation dans Crisp.
// ============================================================

// ---------- CONFIGURATION (à remplir) ----------
var CONFIG = {
  CRISP_IDENTIFIER: PropertiesService.getScriptProperties().getProperty('CRISP_IDENTIFIER'),
  CRISP_KEY:        PropertiesService.getScriptProperties().getProperty('CRISP_KEY'),
  CRISP_WEBSITE_ID: PropertiesService.getScriptProperties().getProperty('CRISP_WEBSITE_ID'),
};
// -----------------------------------------------

var CRISP_API = 'https://api.crisp.chat/v1';

// Point d'entrée : construit la carte affichée dans le panneau Gmail
function buildAddOn(e) {
  var accessToken = e.messageMetadata.accessToken;
  var messageId   = e.messageMetadata.messageId;

  GmailApp.setCurrentMessageAccessToken(accessToken);
  var message = GmailApp.getMessageById(messageId);

  var senderRaw = message.getFrom();           // ex: "John Doe <john@acme.com>"
  var senderEmail = extractEmail(senderRaw);
  var senderName  = extractName(senderRaw) || senderEmail;
  var subject     = message.getSubject();
  var body        = message.getPlainBody().substring(0, 3000); // limité à 3000 cars

  var card = CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader()
      .setTitle('📨 Envoyer vers Crisp')
      .setSubtitle(senderEmail))
    .addSection(
      CardService.newCardSection()
        .addWidget(CardService.newTextParagraph()
          .setText('<b>De :</b> ' + senderName + ' &lt;' + senderEmail + '&gt;'))
        .addWidget(CardService.newTextParagraph()
          .setText('<b>Sujet :</b> ' + subject))
        .addWidget(CardService.newTextButton()
          .setText('🚀 Importer dans Crisp')
          .setOnClickAction(
            CardService.newAction()
              .setFunctionName('importToCrisp')
              .setParameters({
                senderEmail: senderEmail,
                senderName:  senderName,
                subject:     subject,
                body:        body,
                messageId:   messageId
              })
          )
        )
    )
    .build();

  return [card];
}

// Action déclenchée au clic sur le bouton
function importToCrisp(e) {
  var params = e.parameters;
  var senderEmail = params.senderEmail;
  var senderName  = params.senderName;
  var subject     = params.subject;
  var body        = params.body;

  try {
    // 1. Cherche si une conversation existe déjà pour cet email
    var existingSession = findExistingConversation(senderEmail);

    var sessionId;
    var isNew = false;

    if (existingSession) {
      sessionId = existingSession;
    } else {
      // 2. Crée une nouvelle conversation
      sessionId = createConversation(senderEmail, senderName);
      isNew = true;
    }

    // 3. Envoie l'email comme message entrant de C1 (from: user, origin: email)
    var messageContent = '**Sujet : ' + subject + '**\n\n' + body;

    sendUserMessage(sessionId, messageContent);

    // 4. Construit l'URL vers la conversation Crisp
    var crispUrl = 'https://app.crisp.chat/website/' + CONFIG.CRISP_WEBSITE_ID
      + '/inbox/' + sessionId + '/';

    // 5. Carte de confirmation avec lien
    var card = CardService.newCardBuilder()
      .setHeader(CardService.newCardHeader()
        .setTitle(isNew ? '✅ Conversation créée' : '✅ Note ajoutée')
        .setSubtitle(senderEmail))
      .addSection(
        CardService.newCardSection()
          .addWidget(CardService.newTextParagraph()
            .setText(isNew
              ? 'Nouvelle conversation créée pour <b>' + senderEmail + '</b>.'
              : 'Email ajouté en note dans la conversation existante de <b>' + senderEmail + '</b>.'))
          .addWidget(CardService.newTextButton()
            .setText('👁 Ouvrir dans Crisp')
            .setOpenLink(CardService.newOpenLink()
              .setUrl(crispUrl)
              .setOpenAs(CardService.OpenAs.FULL_SIZE)))
          .addWidget(CardService.newTextButton()
            .setText('← Retour')
            .setOnClickAction(CardService.newAction()
              .setFunctionName('goBack')))
      )
      .build();

    return CardService.newActionResponseBuilder()
      .setNavigation(CardService.newNavigation().pushCard(card))
      .build();

  } catch (err) {
    return showError(err.toString());
  }
}

// ============================================================
//  Fonctions API Crisp
// ============================================================

function crispRequest(method, path, payload) {
  var credentials = CONFIG.CRISP_IDENTIFIER + ':' + CONFIG.CRISP_KEY;
  var encoded     = Utilities.base64Encode(credentials);

  var options = {
    method:  method,
    headers: {
      'Authorization': 'Basic ' + encoded,
      'Content-Type':  'application/json',
      'X-Crisp-Tier':  'plugin'
    },
    muteHttpExceptions: true
  };

  if (payload) {
    options.payload = JSON.stringify(payload);
  }

  var response = UrlFetchApp.fetch(CRISP_API + path, options);
  var code     = response.getResponseCode();
  var text     = response.getContentText();

  if (code >= 400) {
    throw new Error('Crisp API ' + code + ' : ' + text);
  }

  return JSON.parse(text);
}

// Cherche une conversation existante par email du contact
function findExistingConversation(email) {
  try {
    var result = crispRequest(
      'GET',
      '/website/' + CONFIG.CRISP_WEBSITE_ID
        + '/conversations/1?search_query=' + encodeURIComponent(email)
        + '&search_type=email'
    );

    if (result.data && result.data.length > 0) {
      // Retourne la conversation la plus récente non résolue, sinon la première
      var convs = result.data;
      for (var i = 0; i < convs.length; i++) {
        if (convs[i].status !== 'resolved') {
          return convs[i].session_id;
        }
      }
      return convs[0].session_id;
    }
  } catch (e) {
    // Si la recherche échoue, on crée une nouvelle conversation
    Logger.log('findExistingConversation error: ' + e);
  }
  return null;
}

// Crée une nouvelle conversation Crisp pour ce contact
function createConversation(email, name) {
  // Étape 1 : créer la session vide
  var created = crispRequest(
    'POST',
    '/website/' + CONFIG.CRISP_WEBSITE_ID + '/conversation',
    {}
  );
  var sessionId = created.data.session_id;

  // Étape 2 : associer l'email et le nom au contact
  crispRequest(
    'PATCH',
    '/website/' + CONFIG.CRISP_WEBSITE_ID + '/conversation/' + sessionId + '/meta',
    {
      email:    email,
      nickname: name
    }
  );

  return sessionId;
}

// Envoie un message comme s'il venait de C1 par email (visible dans le flux de la conversation)
function sendUserMessage(sessionId, content) {
  crispRequest(
    'POST',
    '/website/' + CONFIG.CRISP_WEBSITE_ID + '/conversation/' + sessionId + '/message',
    {
      type:    'text',
      from:    'user',      // apparaît comme message entrant du contact
      origin:  'email',     // canal email (icône email dans Crisp)
      content: content
    }
  );
}

// ============================================================
//  Utilitaires
// ============================================================

function extractEmail(raw) {
  var match = raw.match(/<([^>]+)>/);
  return match ? match[1] : raw.trim();
}

function extractName(raw) {
  var match = raw.match(/^([^<]+)</);
  return match ? match[1].trim() : '';
}

function goBack() {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().popCard())
    .build();
}

function showError(message) {
  var card = CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader().setTitle('❌ Erreur'))
    .addSection(
      CardService.newCardSection()
        .addWidget(CardService.newTextParagraph().setText(message))
        .addWidget(CardService.newTextButton()
          .setText('← Retour')
          .setOnClickAction(CardService.newAction().setFunctionName('goBack')))
    )
    .build();

  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(card))
    .build();
}
