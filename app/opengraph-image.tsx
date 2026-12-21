import { ImageResponse } from 'next/og'

export const alt = 'Juls — Álbum familiar cálido y privado'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export function renderJulsOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '56px 64px',
          backgroundColor: '#FAF6F0',
          backgroundImage:
            'radial-gradient(circle at 14% 18%, rgba(216, 162, 86, 0.22), transparent 46%), radial-gradient(circle at 86% 82%, rgba(196, 109, 78, 0.2), transparent 48%)',
          fontFamily: 'Georgia, serif',
          color: '#2D2620',
          position: 'relative',
        }}
      >
        {/* Subtle outer frame */}
        <div
          style={{
            position: 'absolute',
            inset: '20px',
            borderRadius: '28px',
            border: '1.5px solid #E6DACB',
            display: 'flex',
          }}
        />

        {/* Left column: brand + headline + feature pills */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '620px',
            height: '490px',
            zIndex: 1,
          }}
        >
          {/* Brand header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '20px',
                backgroundColor: '#FFFDF9',
                border: '2px solid #E6DACB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 8px 20px -10px rgba(72, 48, 28, 0.25)',
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="#C46D4E">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div
                style={{
                  fontSize: '36px',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: '#2D2620',
                  display: 'flex',
                }}
              >
                Juls
              </div>
              <div
                style={{
                  fontSize: '15px',
                  fontFamily: 'system-ui, sans-serif',
                  fontWeight: 600,
                  color: '#C46D4E',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  display: 'flex',
                }}
              >
                Álbum familiar privado
              </div>
            </div>
          </div>

          {/* Main copy */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div
              style={{
                fontSize: '54px',
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: '-0.025em',
                color: '#2D2620',
                display: 'flex',
              }}
            >
              Donde los recuerdos no se pierden.
            </div>
            <div
              style={{
                fontSize: '22px',
                lineHeight: 1.45,
                fontFamily: 'system-ui, sans-serif',
                color: '#685D53',
                display: 'flex',
              }}
            >
              Fotos analógicas, la voz de los abuelos, frases de los peques y cápsulas del tiempo,
              solo para vuestra familia.
            </div>
          </div>

          {/* Feature pills */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {['Fotos', 'Notas de voz', 'Cápsulas', 'Frasero'].map((item) => (
              <div
                key={item}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '8px 18px',
                  borderRadius: '999px',
                  backgroundColor: '#FFFDF9',
                  border: '1.5px solid #E6DACB',
                  fontFamily: 'system-ui, sans-serif',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#685D53',
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Cozy Polaroid + Voice note collage */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '410px',
            height: '490px',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {/* Main Polaroid card */}
          <div
            style={{
              width: '360px',
              backgroundColor: '#FFFDF9',
              borderRadius: '22px',
              border: '1.5px solid #E6DACB',
              padding: '18px 18px 26px 18px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 48px -20px rgba(56, 36, 18, 0.28)',
              transform: 'rotate(-2.2deg)',
            }}
          >
            {/* Warm analog photo illustration */}
            <div
              style={{
                width: '100%',
                height: '240px',
                borderRadius: '14px',
                backgroundImage:
                  'linear-gradient(135deg, #F5E2C8 0%, #E7B98A 55%, #C46D4E 100%)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '16px',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {/* Soft sun */}
              <div
                style={{
                  position: 'absolute',
                  right: '26px',
                  top: '22px',
                  width: '72px',
                  height: '72px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255, 232, 180, 0.9)',
                  display: 'flex',
                }}
              />
              {/* Soft hills */}
              <div
                style={{
                  position: 'absolute',
                  left: '-20px',
                  right: '-20px',
                  bottom: '-18px',
                  height: '92px',
                  borderRadius: '50% 50% 0 0',
                  backgroundColor: 'rgba(109, 130, 102, 0.85)',
                  display: 'flex',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255, 253, 249, 0.88)',
                  fontFamily: 'system-ui, sans-serif',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#2D2620',
                  alignSelf: 'flex-start',
                }}
              >
                Polaroid &apos;94
              </div>
              <div
                style={{
                  fontFamily: 'system-ui, sans-serif',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#FFFDF9',
                  zIndex: 1,
                  display: 'flex',
                }}
              >
                Recuerdos en familia
              </div>
            </div>

            {/* Caption */}
            <div
              style={{
                marginTop: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div
                style={{
                  fontSize: '22px',
                  fontStyle: 'italic',
                  fontWeight: 600,
                  color: '#2D2620',
                  display: 'flex',
                }}
              >
                Tarde de otoño en casa
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontFamily: 'system-ui, sans-serif',
                  color: '#8F8377',
                  display: 'flex',
                }}
              >
                Guardado en privado para toda la familia
              </div>
            </div>
          </div>

          {/* Floating voice note chip */}
          <div
            style={{
              marginTop: '-22px',
              marginLeft: '48px',
              width: '300px',
              backgroundColor: '#FFFDF9',
              borderRadius: '18px',
              border: '1.5px solid #D4C3AF',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              boxShadow: '0 16px 32px -14px rgba(56, 36, 18, 0.25)',
              transform: 'rotate(2deg)',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '999px',
                backgroundColor: '#C46D4E',
                color: '#FFFDF9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
                fontWeight: 700,
              }}
            >
              ▶
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                flex: 1,
                height: '28px',
              }}
            >
              {[38, 72, 95, 52, 84, 48, 92, 60, 44, 78, 56, 86, 46, 62].map((h, i) => (
                <div
                  key={i}
                  style={{
                    width: '6px',
                    height: `${Math.round((h / 100) * 26)}px`,
                    borderRadius: '999px',
                    backgroundColor: i < 7 ? '#C46D4E' : '#E6DACB',
                    display: 'flex',
                  }}
                />
              ))}
            </div>
            <div
              style={{
                fontFamily: 'system-ui, sans-serif',
                fontSize: '13px',
                fontWeight: 600,
                color: '#685D53',
                display: 'flex',
              }}
            >
              0:42
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  )
}

export default function OpenGraphImage() {
  return renderJulsOgImage()
}
