import { Resend } from 'resend'

function getResendClient(): { resend: Resend; sender: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) return null
  const sender = process.env.RESEND_SENDER_EMAIL?.trim() || 'Juls <onboarding@resend.dev>'
  return { resend: new Resend(apiKey), sender }
}

interface SendFamilyInviteEmailParams {
  to: string
  familyName: string
  inviterName: string
  inviteUrl: string
  inviteCode: string
}

export async function sendFamilyInviteEmail({
  to,
  familyName,
  inviterName,
  inviteUrl,
  inviteCode,
}: SendFamilyInviteEmailParams): Promise<{ sent: boolean; reason?: string }> {
  const client = getResendClient()
  if (!client) {
    console.info(`[Juls DEV] Invite email for ${to} (${familyName}): ${inviteUrl} [${inviteCode}]`)
    return { sent: false, reason: 'RESEND_API_KEY not configured' }
  }

  const html = `
  <div style="background:#FAF6F0;padding:32px 16px;font-family:Georgia,serif;color:#2D2620;">
    <div style="max-width:520px;margin:0 auto;background:#FFFDF9;border:1px solid #E6DACB;border-radius:20px;padding:32px;">
      <p style="margin:0 0 8px;font-family:sans-serif;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#C46D4E;font-weight:700;">
        Juls · Álbum Familiar Privado
      </p>
      <h1 style="margin:0 0 12px;font-size:26px;line-height:1.25;color:#2D2620;">
        ${inviterName} te invita a «${familyName}»
      </h1>
      <p style="margin:0 0 24px;font-family:sans-serif;font-size:15px;line-height:1.6;color:#685D53;">
        Te hemos guardado un sitio en nuestro álbum familiar privado para ver fotos, escuchar notas de voz y compartir recuerdos juntos. No necesitas inventar ninguna contraseña.
      </p>
      <div style="text-align:center;margin:28px 0;">
        <a href="${inviteUrl}" style="display:inline-block;background:#C46D4E;color:#FFFDF9;text-decoration:none;font-family:sans-serif;font-size:15px;font-weight:600;padding:14px 28px;border-radius:999px;">
          Entrar al álbum familiar
        </a>
      </div>
      <div style="background:#F3ECE1;border-radius:14px;padding:14px 18px;text-align:center;font-family:sans-serif;">
        <div style="font-size:12px;color:#685D53;margin-bottom:4px;">O usa este código familiar:</div>
        <div style="font-size:22px;font-weight:700;letter-spacing:0.14em;color:#2D2620;">${inviteCode}</div>
      </div>
    </div>
  </div>`

  try {
    await client.resend.emails.send({
      from: client.sender,
      to,
      subject: `${inviterName} te invita al álbum familiar «${familyName}» en Juls`,
      html,
    })
    return { sent: true }
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : 'Failed to send email',
    }
  }
}

export async function sendAuthOtpEmail(params: { to: string; otp: string }): Promise<void> {
  const client = getResendClient()
  if (!client) {
    console.info(`[Juls DEV] Código OTP para ${params.to}: ${params.otp}`)
    return
  }

  const html = `
  <div style="background:#FAF6F0;padding:32px 16px;font-family:Georgia,serif;color:#2D2620;">
    <div style="max-width:480px;margin:0 auto;background:#FFFDF9;border:1px solid #E6DACB;border-radius:20px;padding:32px;text-align:center;">
      <p style="margin:0 0 8px;font-family:sans-serif;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#C46D4E;font-weight:700;">
        Juls · Tu código de acceso
      </p>
      <h1 style="margin:0 0 12px;font-size:24px;color:#2D2620;">Entra en tu álbum familiar</h1>
      <p style="margin:0 0 22px;font-family:sans-serif;font-size:14px;color:#685D53;">
        Escribe este código de 6 dígitos en Juls (caduca en 10 minutos):
      </p>
      <div style="background:#F3ECE1;border-radius:14px;padding:18px;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#2D2620;">
        ${params.otp}
      </div>
    </div>
  </div>`

  await client.resend.emails.send({
    from: client.sender,
    to: params.to,
    subject: `Tu código para entrar a Juls: ${params.otp}`,
    html,
  })
}

export async function sendMagicLinkEmail(params: { to: string; url: string }): Promise<void> {
  const client = getResendClient()
  if (!client) {
    console.info(`[Juls DEV] Magic Link para ${params.to}: ${params.url}`)
    return
  }

  const html = `
  <div style="background:#FAF6F0;padding:32px 16px;font-family:Georgia,serif;color:#2D2620;">
    <div style="max-width:480px;margin:0 auto;background:#FFFDF9;border:1px solid #E6DACB;border-radius:20px;padding:32px;text-align:center;">
      <p style="margin:0 0 8px;font-family:sans-serif;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#C46D4E;font-weight:700;">
        Juls · Acceso directo
      </p>
      <h1 style="margin:0 0 12px;font-size:24px;color:#2D2620;">Pulsa para entrar sin contraseña</h1>
      <p style="margin:0 0 24px;font-family:sans-serif;font-size:14px;color:#685D53;">
        Este enlace privado caduca en 10 minutos.
      </p>
      <a href="${params.url}" style="display:inline-block;background:#C46D4E;color:#FFFDF9;text-decoration:none;font-family:sans-serif;font-size:15px;font-weight:600;padding:14px 28px;border-radius:999px;">
        Abrir Juls
      </a>
    </div>
  </div>`

  await client.resend.emails.send({
    from: client.sender,
    to: params.to,
    subject: 'Tu enlace directo para entrar a Juls',
    html,
  })
}
