const { Joi, id } = require('./common');

const body = Joi.string().trim().min(1).max(2000).messages({
  'string.empty': 'Message cannot be empty',
  'string.max': 'Message is too long (max 2000 characters)',
});

const contactQuery = Joi.object({ search: Joi.string().trim().max(100).allow('').default('') });
const startConversation = Joi.object({ user_id: id.required() });
const messagesQuery = Joi.object({
  before: id,
  limit: Joi.number().integer().min(1).max(100).default(30),
});
const sendMessage = Joi.object({ body: body.required() });

// Socket.IO payloads
const socketSend = Joi.object({
  conversation_id: id.required(),
  body: body.required(),
  client_id: Joi.string().pattern(/^[A-Za-z0-9_-]{16,64}$/), // idempotency key for safe retries
});
const socketConversation = Joi.object({ conversation_id: id.required() });

module.exports = { contactQuery, startConversation, messagesQuery, sendMessage, socketSend, socketConversation };
