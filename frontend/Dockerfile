# On part d'une image qui contient deja Node
FROM node:22-alpine

# Dossier de travail dans le conteneur
WORKDIR /app

# On copie d'abord la liste des dependances et on les installe
COPY package*.json ./
RUN npm install

# Puis on copie le reste du code
COPY . .

# Le port utilise par Vite
EXPOSE 5173

# La commande lancee au demarrage (--host pour etre accessible depuis le navigateur)
CMD ["npm", "run", "dev", "--", "--host"]