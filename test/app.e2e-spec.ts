import { HttpStatus, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from 'src/app.module';
import { PrismaService } from 'src/prisma/prisma.service';
import * as pactum from 'pactum';
import { AuthDto } from 'src/auth/dto';
import { EditUserDto } from 'src/user/dto';
import { CreateBookmarkDto, EditBookmarkDto } from 'src/bookmark/dto';

describe('App e2e', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

    await app.init();
    await app.listen(3000);

    prisma = app.get(PrismaService);
    await prisma.cleanDb();
    pactum.request.setBaseUrl('http://localhost:3000');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Auth', () => {
    const dto: AuthDto = {
      email: 'vlad@gmail.com',
      password: '1234556',
    };

    describe('Signup', () => {
      it('should throw if email empty', () => {
        return pactum
          .spec()
          .post('/auth/signup')
          .withBody({
            password: dto.password,
          })
          .expectStatus(HttpStatus.BAD_REQUEST);
      });

      it('should throw if password empty', () => {
        return pactum
          .spec()
          .post('/auth/signup')
          .withBody({
            email: dto.email,
          })
          .expectStatus(HttpStatus.BAD_REQUEST);
      });

      it('should throw if no body provided', () => {
        return pactum
          .spec()
          .post('/auth/signup')
          .expectStatus(HttpStatus.BAD_REQUEST);
      });

      it('should signup', () => {
        return pactum
          .spec()
          .post('/auth/signup')
          .withBody(dto)
          .expectStatus(HttpStatus.CREATED);
      });

      it('should throw if user tries to signup again with the same credentials', () => {
        return pactum
          .spec()
          .post('/auth/signup')
          .withBody(dto)
          .expectStatus(HttpStatus.CONFLICT);
      });
    });
    describe('Signin', () => {
      it('should signin', () => {
        return pactum
          .spec()
          .post('/auth/signin')
          .withBody(dto)
          .expectStatus(HttpStatus.OK)
          .stores('userAt', 'access_token');
      });

      it('should throw if password empty', () => {
        return pactum
          .spec()
          .post('/auth/signin')
          .withBody({
            email: dto.email,
          })
          .expectStatus(HttpStatus.BAD_REQUEST);
      });

      it('should throw if email empty', () => {
        return pactum
          .spec()
          .post('/auth/signin')
          .withBody({ email: dto.email })
          .expectStatus(HttpStatus.BAD_REQUEST);
      });

      it('should throw if no body passed', () => {
        return pactum
          .spec()
          .post('/auth/signin')
          .expectStatus(HttpStatus.BAD_REQUEST);
      });
    });
  });

  describe('User', () => {
    describe('Get me', () => {
      it('should get current user', () => {
        return (
          pactum
            .spec()
            .withHeaders('Authorization', 'Bearer $S{userAt}')
            // .withHeaders({ Authorization: 'Bearer $S{userAt}' })
            .get('/users/me')
            .expectStatus(HttpStatus.OK)
        );
      });
      describe('Edit User', () => {
        it('should edit user', () => {
          const dto: EditUserDto = {
            firstName: 'Saviour',
            email: 'saviou@mai.com',
          };

          return pactum
            .spec()
            .withHeaders('Authorization', 'Bearer $S{userAt}')
            .patch('/users')
            .withBody(dto)
            .expectStatus(HttpStatus.OK)
            .expectBodyContains(dto.firstName)
            .expectBodyContains(dto.email);
        });
      });
    });
  });

  describe('Bookmarks', () => {
    const dto: CreateBookmarkDto = {
      title: 'Pinnacle of miracles',
      description: 'For the high and mighty',
      link: 'https://search.brave.com/search?q=google+drive&source=desktop',
    };

    describe('Get empty Bookmarks', () => {
      it('should get bookmarks', () => {
        return pactum
          .spec()
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .get('/bookmarks')
          .expectStatus(HttpStatus.OK)
          .expectBody([]);
      });
    });

    describe('Create Bookmark', () => {
      it('should create bookmark', () => {
        return pactum
          .spec()
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .post('/bookmarks')
          .withBody(dto)
          .expectStatus(HttpStatus.CREATED)
          .stores('bookmarkId', 'id');
      });
    });
    describe('Get Bookmarks', () => {
      it('should get bookmarks', () => {
        return pactum
          .spec()
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .get('/bookmarks')
          .expectStatus(HttpStatus.OK)
          .expectBodyContains(dto.title)
          .expectJsonLength(1);
      });
    });
    describe('Get Bookmark by Id', () => {
      it('should get bookmark by Id', () => {
        return pactum
          .spec()
          .get('/bookmarks/{id}')
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .withPathParams('id', '$S{bookmarkId}')
          .expectStatus(HttpStatus.OK)
          .expectBodyContains(dto.link)
          .expectBodyContains('$S{bookmarkId}');
      });
    });
    describe('Edit Bookmark by Id', () => {
      const dto: EditBookmarkDto = {
        description: "I'm hungry as hell",
        title: 'Confused as hello',
      };

      it('should edit bookmark', () => {
        return pactum
          .spec()
          .patch('/bookmarks/{id}')
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .withPathParams('id', '$S{bookmarkId}')
          .withBody(dto)
          .expectStatus(HttpStatus.OK)
          .expectBodyContains('$S{bookmarkId}')
          .inspect();
      });
    });
    describe('Delete Bookmark by Id', () => {
      it('should delete bookmark', () => {
        return pactum
          .spec()
          .delete('/bookmarks/{id}')
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .withPathParams('id', '$S{bookmarkId}')
          .expectStatus(HttpStatus.NO_CONTENT)
          .inspect();
      });

      it('should get empty bookmark', () => {
        return pactum
          .spec()
          .get('/bookmarks')
          .withPathParams('id', '$S{bookmarkId}')
          .withHeaders('Authorization', 'Bearer $S{userAt}')
          .expectStatus(HttpStatus.OK)
          .expectJsonLength(0);
      });
    });
  });
});
