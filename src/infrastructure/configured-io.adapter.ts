import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';

export class ConfiguredIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const serverOptions: Partial<ServerOptions> = {
      ...options,
      cors: { origin: this.origins, credentials: true, methods: ['GET', 'POST'] },
      allowRequest: (request, callback) => {
        const { origin } = request.headers;
        callback(null, origin === undefined || this.origins.includes(origin));
      },
      maxHttpBufferSize: 16 * 1024,
    };
    return super.createIOServer(port, serverOptions);
  }
}
