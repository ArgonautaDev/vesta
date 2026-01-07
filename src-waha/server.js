const fastify = require('fastify')({ logger: true })
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeInMemoryStore } = require('@whiskeysockets/baileys')
const QRCode = require('qrcode')
const pino = require('pino')
const fs = require('fs')

// Configuration
const path = require('path')

// Configuration
const PORT = process.env.PORT || 3001
const WEBHOOK_URL = process.env.WEBHOOK_URL || 'http://localhost:3002/webhook'
const DATA_DIR = process.argv[2] || process.cwd()
const AUTH_FOLDER = path.join(DATA_DIR, 'waha_auth_info_baileys')
const STORE_FILE = path.join(DATA_DIR, 'baileys_store.json')

if (!fs.existsSync(DATA_DIR)) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }) } catch(e) {}
}

// Global State
let sock
let qrCodeData = null
let connectionStatus = 'STARTING'

// In-memory store for chats/messages (Simple cache)
const store = makeInMemoryStore({ logger: pino({ level: 'silent' }) })
try { if(fs.existsSync(STORE_FILE)) store.readFromFile(STORE_FILE) } catch(e) {}
setInterval(() => {
    store.writeToFile(STORE_FILE)
}, 10_000)

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER)
    const { version } = await fetchLatestBaileysVersion()

    sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: true, // Useful for dev
        logger: pino({ level: 'silent' }),
        markOnlineOnConnect: true,
        generateHighQualityLinkPreview: true,
    })

    store.bind(sock.ev)

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update
        
        if (qr) {
            console.log('QR Received')
            qrCodeData = qr
            connectionStatus = 'SCAN_QR'
        }

        if (connection === 'close') {
            connectionStatus = 'DISCONNECTED'
            qrCodeData = null
            const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut
            console.log('Connection closed due to ', lastDisconnect?.error, ', reconnecting ', shouldReconnect)
            if (shouldReconnect) {
                // Retry in a bit
                setTimeout(connectToWhatsApp, 3000)
            } else {
                console.log('Logged out. Delete auth folder to restart.')
                // Ideally clean up auth folder here if logged out?
            }
        } else if (connection === 'open') {
            console.log('Opened connection')
            connectionStatus = 'CONNECTED'
            qrCodeData = null
        }
    })

    sock.ev.on('messages.upsert', async (m) => {
        if (m.type === 'notify' || m.type === 'append') {
            for (const msg of m.messages) {
               // Notify Webhook
               await sendToWebhook(msg)
            }
        }
    })
}

async function sendToWebhook(msg) {
    if (!msg.key.remoteJid) return

    // Transform to Waha Webhook Format
    // We try to match: WebhookPayload in models.rs
    /*
    pub struct WebhookMessagePayload {
        pub id: String,
        pub timestamp: i64,
        pub from: String,
        pub to: String,
        pub body: Option<String>,
        pub hasMedia: bool,
        pub fromMe: Option<bool>,
        pub ack: Option<i32>,
        ...
    }
    */
    
    // Simplification for text/conversation
    let body = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || ""
    
    // Baileys 'from' is remoteJid if not from me.
    // My JID? sock.user.id
    const myJid = sock?.user?.id?.split(':')[0] + '@s.whatsapp.net'
    const from = msg.key.fromMe ? myJid : msg.key.remoteJid
    const to = msg.key.fromMe ? msg.key.remoteJid : myJid

    // Check media
    const hasMedia = !!(msg.message?.imageMessage || msg.message?.videoMessage || msg.message?.audioMessage || msg.message?.documentMessage)

    const payload = {
        event: "message", // Generic event name Waha uses? check bot.rs handling
        payload: {
            id: msg.key.id,
            timestamp: msg.messageTimestamp, // Baileys gives seconds or Long
            from: from,
            to: to,
            body: body,
            hasMedia: hasMedia,
            fromMe: msg.key.fromMe,
            ack: 0, // Mock
            _data: msg // Pass full object just in case
        }
    }

    // Fix timestamp if Long (low/high)
    if (typeof payload.payload.timestamp === 'object') {
        payload.payload.timestamp = payload.payload.timestamp.low || Date.now() / 1000
    }

    try {
        await fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
    } catch (e) {
        console.error('Webhook failed', e.message)
    }
}


// --- API Endpoints ---

// 1. Send Text
fastify.post('/api/sendText', async (req, reply) => {
    // Body: { chatId, text, session }
    const { chatId, text } = req.body
    if (!sock) return reply.code(503).send({ error: "Not connected" })
    
    // Ensure chatId format
    const jid = chatId.includes('@') ? chatId : chatId + '@s.whatsapp.net' // Waha often uses @s.whatsapp.net or c.us
    // Note: client.rs sends @c.us if no @ present.
    // Baileys expects @s.whatsapp.net for individuals.
    // We should normalize. @c.us is legacy/web? Baileys uses s.whatsapp.net
    // Helper:
    const finalJid = jid.replace('@c.us', '@s.whatsapp.net')

    await sock.sendMessage(finalJid, { text: text })
    return { status: "success" }
})

// 2. Send Buttons (Baileys support for buttons is flaky/deprecated on some versions, but let's try or fallback to text)
fastify.post('/api/sendButton', async (req, reply) => {
    const { chatId, text, buttons } = req.body
    if (!sock) return reply.code(503).send({ error: "Not connected" })
    
    const jid = chatId.includes('@') ? chatId : chatId + '@s.whatsapp.net'
    const finalJid = jid.replace('@c.us', '@s.whatsapp.net')

    // Baileys 'buttons' message structure
    // Since early 2024 buttons are tricky. We might just send text with options if buttons fail.
    // For now, let's try interactive message or simple text fallback.
    // Vesta implementation sends: { id, text }
    
    // Fallback: Send text list
    const optionsText = buttons.map(b => `- ${b.text}`).join('\n')
    const fullText = `${text}\n\n${optionsText}`
    
    await sock.sendMessage(finalJid, { text: fullText })
    return { status: "success" }
})

// 3. Get Chats
fastify.get('/api/chats', async (req, reply) => {
    // Helper to query store
    const chats = []
    if (store) {
        // store.chats is a Map
        // We need to convert to array and match WahaChat format
        /*
        pub struct WahaChat {
            pub id: String,
            pub name: Option<String>,
            pub unreadCount: Option<i32>,
            pub timestamp: Option<i64>,
            pub lastMessage: Option<WebhookMessagePayload>,
        }
        */
        const all = store.chats.all() // returns array?
        
        for (const c of all) {
             const contact = store.contacts[c.id] || {}
             chats.push({
                 id: c.id.replace('@s.whatsapp.net', '@c.us'),
                 name: c.name || c.notify || c.verifiedName || contact.name || contact.notify || c.id.split('@')[0],
                 unreadCount: c.unreadCount || 0,
                 timestamp: c.conversationTimestamp?.low || Math.floor(Date.now()/1000),
                 lastMessage: null
             })
        }
    }
    return chats
})

// 4. Get Messages
fastify.get('/api/messages', async (req, reply) => {
    const { chatId, limit } = req.query
    const limitNum = parseInt(limit) || 50
    // Baileys store messages: store.messages[chatId] -> array
    // Normalize JID
    const jid = chatId.replace('@c.us', '@s.whatsapp.net')
    
    const msgs = store.messages[jid]?.array || []
    const sliced = msgs.slice(-limitNum)
    
    // Map to WahaMessage
    return sliced.map(m => {
        const from = m.key.fromMe ? (sock.user?.id?.split(':')[0] + '@s.whatsapp.net') : m.key.remoteJid
        const to = m.key.fromMe ? m.key.remoteJid : (sock.user?.id?.split(':')[0] + '@s.whatsapp.net')
        
        let body = m.message?.conversation || m.message?.extendedTextMessage?.text || ""
        
        return {
            id: m.key.id,
            from: from.replace('@s.whatsapp.net', '@c.us'),
            to: to.replace('@s.whatsapp.net', '@c.us'),
            body: body,
            timestamp: m.messageTimestamp?.low || m.messageTimestamp,
            hasMedia: false, // Check
            fromMe: m.key.fromMe,
            ack: 0
        }
    })
})

// 5. Get Profile Pic
fastify.get('/api/contacts/profile-pic', async (req, reply) => {
    const { contactId } = req.query
    if (!sock) return { profilePicUrl: "" }
    
    try {
        const jid = contactId.replace('@c.us', '@s.whatsapp.net')
        const ppUrl = await sock.profilePictureUrl(jid, 'image')
        return { profilePicUrl: ppUrl }
    } catch (e) {
        return { profilePicUrl: "" } // Not found or error
    }
})

// 6. Config/Status/QR
fastify.get('/api/screenshot', async (req, reply) => {
    // If connected, maybe return screenshot of app? Nah.
    // If scanning, return QR as image.
    if (connectionStatus === 'SCAN_QR' && qrCodeData) {
        // Generate buffer
        const buffer = await QRCode.toBuffer(qrCodeData)
        reply.type('image/png').send(buffer)
    } else {
        reply.code(404).send({ status: connectionStatus })
    }
})

fastify.get('/api/sessions', async (req, reply) => {
    // Mock response for session list, plus STATUS
    return [{
        name: "default",
        status: connectionStatus,
        config: {
            me: sock?.user
        }
    }]
})

// Start
connectToWhatsApp()

fastify.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
    if (err) {
        fastify.log.error(err)
        process.exit(1)
    }
})
